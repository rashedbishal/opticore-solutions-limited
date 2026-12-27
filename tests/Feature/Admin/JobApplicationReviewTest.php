<?php

use App\Models\Admin;
use App\Models\JobApplication;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    $this->admin = Admin::factory()->withPermissions(['job-applications'])->create();
});

function application(array $attributes = []): JobApplication
{
    Storage::disk('local')->put('resumes/'.($path = uniqid().'.pdf'), '%PDF');

    return JobApplication::factory()->create($attributes + ['resume_path' => "resumes/{$path}"]);
}

it('starts every application as new and lets HR mark it shortlisted or rejected', function () {
    $application = application();
    expect($application->fresh()->status)->toBe('new');

    $this->actingAs($this->admin, 'admin')->put(route('admin.job-applications.update', $application), ['status' => 'shortlisted'])->assertRedirect();
    expect($application->fresh()->status)->toBe('shortlisted');

    $this->actingAs($this->admin, 'admin')->put(route('admin.job-applications.update', $application), ['status' => 'hired'])->assertSessionHasErrors('status');
    expect($application->fresh()->status)->toBe('shortlisted');
});

it('keeps private notes and does not change the status when only notes are sent', function () {
    $application = application(['status' => 'shortlisted']);

    $this->actingAs($this->admin, 'admin')->put(route('admin.job-applications.update', $application), ['notes' => 'Strong reel, call on Sunday'])->assertRedirect();

    expect($application->fresh()->notes)->toBe('Strong reel, call on Sunday')->and($application->fresh()->status)->toBe('shortlisted');
    $this->actingAs($this->admin, 'admin')->put(route('admin.job-applications.update', $application), ['notes' => str_repeat('x', 5001)])->assertSessionHasErrors('notes');
});

it('searches by name, e-mail, role or phone and filters by status', function () {
    application(['name' => 'Rina Akter', 'email' => 'rina@example.com', 'role' => 'Video Editor', 'phone' => '01711111111']);
    application(['name' => 'Karim Uddin', 'email' => 'karim@example.com', 'role' => 'Developer', 'phone' => '01822222222', 'status' => 'rejected']);

    $names = fn (string $query) => collect($this->actingAs($this->admin, 'admin')->get('/admin/job-applications?'.$query)->viewData('page')['props']['jobApplications']['data'])->pluck('name')->all();

    expect($names('q=rina'))->toBe(['Rina Akter'])
        ->and($names('q=developer'))->toBe(['Karim Uddin'])
        ->and($names('q=0182'))->toBe(['Karim Uddin'])
        ->and($names('status=rejected'))->toBe(['Karim Uddin'])
        ->and($names('q=rina&status=rejected'))->toBe([])
        ->and($names(''))->toHaveCount(2);
});

it('refuses an unknown status filter', function () {
    $this->actingAs($this->admin, 'admin')->get('/admin/job-applications?status=hired')->assertSessionHasErrors('status');
});

it('keeps people without the job applications permission out', function () {
    $other = Admin::factory()->withPermissions(['employees'])->create();
    $this->actingAs($other, 'admin')->put(route('admin.job-applications.update', application()), ['status' => 'rejected'])->assertForbidden();
});

it('deletes applications and their résumé files after the retention period only', function () {
    $old = application(['created_at' => now()->subMonths(13)]);
    $recent = application(['created_at' => now()->subMonths(11)]);

    $this->artisan('careers:prune-applications')->assertSuccessful();

    expect(JobApplication::whereKey($old->id)->exists())->toBeFalse()->and(JobApplication::whereKey($recent->id)->exists())->toBeTrue();
    Storage::disk('local')->assertMissing($old->resume_path);
    Storage::disk('local')->assertExists($recent->resume_path);
});

it('lets the number of months be chosen and switched off', function () {
    $application = application(['created_at' => now()->subMonths(7)]);

    $this->artisan('careers:prune-applications', ['--months' => 12])->assertSuccessful();
    expect(JobApplication::whereKey($application->id)->exists())->toBeTrue();

    $this->artisan('careers:prune-applications', ['--months' => 6])->assertSuccessful();
    expect(JobApplication::whereKey($application->id)->exists())->toBeFalse();

    $kept = application(['created_at' => now()->subYears(5)]);
    config(['careers.retention_months' => 0]);
    $this->artisan('careers:prune-applications')->assertSuccessful();
    expect(JobApplication::whereKey($kept->id)->exists())->toBeTrue();
});
