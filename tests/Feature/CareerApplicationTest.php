<?php

use App\Models\JobApplication;
use App\Support\Health\VirusScannerCheck;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
});

it('submits a valid career application', function () {
    $this->post(route('careerApply'), [
        'name' => 'Alice Applicant',
        'email' => 'alice@example.com',
        'phone' => '+1 555 123 4567',
        'role' => 'Frontend Developer',
        'portfolio_url' => 'https://alice.example.com',
        'resume' => UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf'),
    ])
        ->assertRedirect()
        ->assertSessionHas('success', 'Your application has been submitted successfully.');

    $application = JobApplication::sole();

    expect($application->name)->toBe('Alice Applicant')
        ->and($application->resume_original_name)->toBe('resume.pdf');

    Storage::disk('local')->assertExists($application->resume_path);
});

it('submits a valid career application without an optional portfolio url', function () {
    $this->post(route('careerApply'), [
        'name' => 'Bob Applicant',
        'email' => 'bob@example.com',
        'phone' => '+1 555 987 6543',
        'role' => 'Backend Developer',
        'resume' => UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf'),
    ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $this->assertDatabaseHas('job_applications', [
        'name' => 'Bob Applicant',
        'portfolio_url' => null,
    ]);
});

it('validates required fields on a career application', function () {
    $this->post(route('careerApply'), [])
        ->assertInvalid(['name', 'email', 'phone', 'role', 'resume']);
});

it('rejects an invalid email format on a career application', function () {
    $this->post(route('careerApply'), [
        'name' => 'Alice Applicant',
        'email' => 'not-an-email',
        'phone' => '+1 555 123 4567',
        'role' => 'Frontend Developer',
        'resume' => UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf'),
    ])->assertInvalid(['email']);
});

it('rejects an invalid portfolio url on a career application', function () {
    $this->post(route('careerApply'), [
        'name' => 'Alice Applicant',
        'email' => 'alice@example.com',
        'phone' => '+1 555 123 4567',
        'role' => 'Frontend Developer',
        'portfolio_url' => 'not-a-url',
        'resume' => UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf'),
    ])->assertInvalid(['portfolio_url']);
});

it('rejects a non-pdf resume on a career application', function () {
    $this->post(route('careerApply'), [
        'name' => 'Alice Applicant',
        'email' => 'alice@example.com',
        'phone' => '+1 555 123 4567',
        'role' => 'Frontend Developer',
        'resume' => UploadedFile::fake()->image('resume.jpg'),
    ])->assertInvalid(['resume']);
});

it('rejects a resume exceeding the maximum file size', function () {
    $this->post(route('careerApply'), [
        'name' => 'Alice Applicant',
        'email' => 'alice@example.com',
        'phone' => '+1 555 123 4567',
        'role' => 'Frontend Developer',
        'resume' => UploadedFile::fake()->create('resume.pdf', 5121, 'application/pdf'),
    ])->assertInvalid(['resume']);
});

it('throttles repeated career application submissions', function () {
    $payload = [
        'name' => 'Throttle Tester',
        'email' => 'throttle@example.com',
        'phone' => '+1 555 000 0000',
        'role' => 'QA Engineer',
    ];

    for ($i = 0; $i < 3; $i++) {
        $this->post(route('careerApply'), [
            ...$payload,
            'resume' => UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf'),
        ])->assertRedirect();
    }

    $this->post(route('careerApply'), [
        ...$payload,
        'resume' => UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf'),
    ])->assertStatus(429);
});

/** A stand-in for the virus scanner program: it notes how it was called, and answers by what the file says. */
function fakeVirusScanner(): string
{
    $dir = sys_get_temp_dir().'/fake-scanner-'.bin2hex(random_bytes(4));
    mkdir($dir);
    file_put_contents($dir.'/scan.sh', <<<'SH'
#!/bin/sh
echo "$@" >> "$0.args"
if [ "$1" = "--ping" ]; then
  if [ -e "$0.deaf" ]; then echo "ERROR: Could not connect to clamd" >&2; exit 2; fi
  echo PONG; exit 0
fi
for last; do :; done
if grep -q EICAR "$last"; then echo "$last: Test-Signature FOUND"; exit 1; fi
if grep -q BROKEN "$last"; then echo "$last: The scanner could not read this file ERROR"; exit 2; fi
echo "$last: OK"
SH);
    chmod($dir.'/scan.sh', 0755);

    return $dir.'/scan.sh';
}

function careerForm(UploadedFile $resume): array
{
    return ['name' => 'Alice Applicant', 'email' => 'alice@example.com', 'phone' => '+1 555 123 4567', 'role' => 'Frontend Developer', 'resume' => $resume];
}

it('refuses an infected upload and keeps it apart, calling the scanner so that it works inside PHP-FPM', function () {
    $scanner = fakeVirusScanner();
    config(['security.clamav' => $scanner]);

    $this->post(route('careerApply'), careerForm(UploadedFile::fake()->createWithContent('resume.pdf', 'EICAR test')))
        ->assertSessionHasErrors(['file' => 'This file looks infected and was refused.']);

    expect(JobApplication::count())->toBe(0)
        ->and(Storage::disk('local')->allFiles('quarantine'))->toHaveCount(1)
        // --fdpass fails inside PHP-FPM's sandbox ("Not a regular file"); --stream sends the bytes and works there
        ->and(file_get_contents($scanner.'.args'))->toContain('--stream')->not->toContain('--fdpass');

    File::deleteDirectory(dirname($scanner));
});

it('refuses an upload, and logs why, when the scanner cannot check it, and lets a clean one through', function () {
    $scanner = fakeVirusScanner();
    config(['security.clamav' => $scanner]);
    Log::spy();

    $this->post(route('careerApply'), careerForm(UploadedFile::fake()->createWithContent('resume.pdf', 'BROKEN')))
        ->assertSessionHasErrors(['file' => 'Files cannot be checked right now. Please try again shortly.']);

    // The scanner prints its own complaint on stdout: the log must carry it, or nobody can tell what went wrong.
    Log::shouldHaveReceived('error')->withArgs(fn (string $message, array $context): bool => $message === 'The virus scanner failed.'
        && $context['exit'] === 2
        && str_contains($context['output'], 'could not read this file'));

    $this->post(route('careerApply'), careerForm(UploadedFile::fake()->create('resume.pdf', 200, 'application/pdf')))
        ->assertSessionHas('success');

    expect(JobApplication::count())->toBe(1);

    File::deleteDirectory(dirname($scanner));
});

it('reports the virus scanner as fine only when its service answers a ping', function () {
    $scanner = fakeVirusScanner();
    config(['security.clamav' => $scanner]);
    $check = VirusScannerCheck::new();

    expect($check->run()->status->value)->toBe('ok')
        // the ping is clamdscan's own; --fdpass would fail inside PHP-FPM
        ->and(file_get_contents($scanner.'.args'))->toContain('--ping 1')->not->toContain('--fdpass');

    // the program is still there, but its service has stopped: every upload would be refused while Health stayed green
    touch($scanner.'.deaf');
    $result = $check->run();

    expect($result->status->value)->toBe('failed')
        ->and($result->getNotificationMessage())->toContain('service is not answering')->toContain('clamav-daemon');

    File::deleteDirectory(dirname($scanner));
});

it('fails the virus scanner check when the program cannot be run, and keeps its old answers when none is set up', function () {
    $scanner = fakeVirusScanner();
    chmod($scanner, 0644);
    config(['security.clamav' => $scanner]);

    $result = VirusScannerCheck::new()->run();

    expect($result->status->value)->toBe('failed')
        ->and($result->getNotificationMessage())->toContain('cannot be run');

    config(['security.clamav' => null]);

    expect(VirusScannerCheck::new()->run()->status->value)->toBe('warning');

    app()->detectEnvironment(fn (): string => 'production');

    expect(VirusScannerCheck::new()->run()->status->value)->toBe('failed');

    File::deleteDirectory(dirname($scanner));
});
