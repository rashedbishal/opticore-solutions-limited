<?php

use App\Models\Admin;
use App\Models\Company;
use App\Models\Deliverable;
use App\Models\User;
use App\Support\Projects\Deliverables;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    Storage::fake('local');
    $this->deliverables = app(Deliverables::class);
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->editorAccount] = staffMember(departmentId: $this->department);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->built = projectWithTask($this->department);
    $this->project = $this->built['project'];
    $this->client = User::factory()->create(['email_verified_at' => now()]);
    $this->deliverable = $this->deliverables->create($this->project, 'Final reel', $this->built['sub']);
});

function pdf(string $name = 'cut.mp4'): UploadedFile
{
    return UploadedFile::fake()->create($name, 100, 'video/mp4');
}

it('refuses a deliverable for a sub-project of another project', function () {
    $this->deliverables->create($this->project, 'Wrong', projectWithTask()['sub']);
})->throws(ValidationException::class);

it('starts with the usual two revisions included and waits for an upload', function () {
    expect((int) $this->deliverable->refresh()->getAttribute('included_revisions'))->toBe(2)
        ->and($this->deliverable->load('versions')->state())->toBe('needs_upload');
});

it('keeps each upload as the next version', function () {
    $v1 = $this->deliverables->upload($this->deliverable, pdf(), $this->editorAccount);
    $this->deliverables->review($v1, false, 'wrong aspect', $this->leaderAccount);
    $v2 = $this->deliverables->upload($this->deliverable->refresh(), pdf('cut2.mp4'), $this->editorAccount);

    expect([$v1->version, $v2->version])->toBe([1, 2])->and($v2->review)->toBe('pending');
    Storage::disk('local')->assertExists($v2->file_path);
});

it('refuses another upload while the last one is being reviewed or is with the client', function () {
    $v1 = $this->deliverables->upload($this->deliverable, pdf(), $this->editorAccount);

    expect(fn () => $this->deliverables->upload($this->deliverable->refresh(), pdf(), $this->editorAccount))->toThrow(ValidationException::class);

    $this->deliverables->review($v1, true, null, $this->leaderAccount);

    expect(fn () => $this->deliverables->upload($this->deliverable->refresh(), pdf(), $this->editorAccount))->toThrow(ValidationException::class);
});

it('takes a link to a big file instead of an upload', function () {
    $v = $this->deliverables->uploadLink($this->deliverable, 'https://drive.example.test/f/1', 'Final reel (Drive)', $this->editorAccount);

    expect($v->external_url)->toBe('https://drive.example.test/f/1')->and($v->file_path)->toBeNull();
});

describe('the Team Leader\'s check before the client sees a file', function () {
    beforeEach(fn () => $this->version = $this->deliverables->upload($this->deliverable, pdf(), $this->editorAccount));

    it('is for the department\'s Team Leader or a Super Admin only', function () {
        expect($this->deliverables->mayReview($this->version, $this->leaderAccount))->toBeTrue()
            ->and($this->deliverables->mayReview($this->version, $this->boss))->toBeTrue()
            ->and($this->deliverables->mayReview($this->version, $this->editorAccount))->toBeFalse()
            ->and(fn () => $this->deliverables->review($this->version, true, null, $this->editorAccount))->toThrow(ValidationException::class);
    });

    it('releases an approved version to the client', function () {
        $this->deliverables->review($this->version, true, 'looks good', $this->leaderAccount);

        expect($this->version->refresh()->review)->toBe('approved')->and($this->version->released_at)->not->toBeNull();
    });

    it('keeps a rejected version from the client and asks for a new one', function () {
        $this->deliverables->review($this->version, false, 'redo', $this->leaderAccount);

        expect($this->version->refresh()->released_at)->toBeNull()->and($this->deliverable->load('versions')->state())->toBe('needs_upload');
    });

    it('is decided once', function () {
        $this->deliverables->review($this->version, true, null, $this->leaderAccount);

        $this->deliverables->review($this->version->refresh(), false, null, $this->leaderAccount);
    })->throws(ValidationException::class);
});

describe('the client\'s decision', function () {
    beforeEach(function () {
        $this->version = $this->deliverables->upload($this->deliverable, pdf(), $this->editorAccount);
        $this->deliverables->review($this->version, true, null, $this->leaderAccount);
        $this->version->refresh();
    });

    it('approves a released version', function () {
        $this->deliverables->clientDecide($this->version, true, null, $this->client);

        expect($this->version->refresh()->client_decision)->toBe('approved')->and($this->deliverable->load('versions')->state())->toBe('approved');
    });

    it('needs a note to ask for changes, and counts the request as a revision', function () {
        expect(fn () => $this->deliverables->clientDecide($this->version, false, '  ', $this->client))->toThrow(ValidationException::class);

        $this->deliverables->clientDecide($this->version, false, 'make it shorter', $this->client);

        expect($this->version->refresh()->client_decision)->toBe('changes_requested')
            ->and($this->deliverables->revisions($this->deliverable->refresh()))->toBe(1)
            ->and($this->deliverable->load('versions')->state())->toBe('changes_requested');
    });

    it('cannot be decided twice', function () {
        $this->deliverables->clientDecide($this->version, true, null, $this->client);

        $this->deliverables->clientDecide($this->version->refresh(), false, 'changed my mind', $this->client);
    })->throws(ValidationException::class);

    it('cannot be decided for a version that was not released', function () {
        $draft = $this->deliverables->upload($this->deliverables->create($this->project, 'Second file', $this->built['sub']), pdf(), $this->editorAccount);

        $this->deliverables->clientDecide($draft, true, null, $this->client);
    })->throws(ValidationException::class);

    it('cannot be made on an older version once a newer one exists', function () {
        $this->deliverables->clientDecide($this->version, false, 'change it', $this->client);
        $second = $this->deliverables->upload($this->deliverable->refresh(), pdf('v2.mp4'), $this->editorAccount);
        $this->deliverables->review($second, true, null, $this->leaderAccount);

        $this->deliverables->clientDecide($this->version->refresh(), true, null, $this->client);
    })->throws(ValidationException::class);

    it('lets the reviewer record whether a revision was our fault, only for a change request', function () {
        expect(fn () => $this->deliverables->recordCause($this->version, 'ours', $this->leaderAccount))->toThrow(ValidationException::class);

        $this->deliverables->clientDecide($this->version, false, 'change', $this->client);
        $this->deliverables->recordCause($this->version->refresh(), 'client', $this->leaderAccount);

        expect($this->version->refresh()->getAttribute('revision_cause'))->toBe('client')
            ->and(fn () => $this->deliverables->recordCause($this->version, 'ours', $this->editorAccount))->toThrow(ValidationException::class);
    });
});

it('never sends a file a client has not been given, through the client project screen', function () {
    $company = Company::factory()->create();
    $built = projectWithTask($this->department, ['company_id' => $company->id]);
    $client = User::factory()->create(['email_verified_at' => now()]);
    $client->forceFill(['company_id' => $company->id])->save();
    $deliverable = $this->deliverables->create($built['project'], 'Secret cut', $built['sub']);
    $this->deliverables->upload($deliverable, pdf(), $this->editorAccount);

    $this->actingAs($client)->get(route('projects.show', $built['project']->id))
        ->assertInertia(fn ($page) => $page->has('deliverables', 0));
});

it('counts a state of needs upload for a deliverable with no versions', function () {
    expect(Deliverable::query()->findOrFail($this->deliverable->id)->load('versions')->state())->toBe('needs_upload');
});
