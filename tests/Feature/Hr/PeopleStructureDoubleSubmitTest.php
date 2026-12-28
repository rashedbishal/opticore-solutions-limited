<?php

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Support\Approvals\ApprovalEngine;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

it('keeps a job application whose file name is very long', function () {
    Storage::fake('local');

    $this->post(route('careerApply'), [
        'name' => 'A', 'email' => 'a@example.com', 'phone' => '01700000000', 'role' => 'Editor',
        'resume' => UploadedFile::fake()->create(str_repeat('n', 300).'.pdf', 10, 'application/pdf'),
    ])->assertSessionHasNoErrors()->assertRedirect();

    expect(JobApplication::query()->value('resume_original_name'))->toEndWith('.pdf')->toHaveLength(200);
});

it('saves a job listing with the order box left empty, and refuses an impossible order', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');
    $listing = ['title' => 'Editor', 'location' => 'Dhaka', 'type' => 'Full-time', 'description' => 'Edits.', 'is_active' => true];

    $this->post(route('admin.job-listings.store'), $listing + ['sort_order' => ''])->assertSessionHasNoErrors()->assertRedirect();
    $saved = JobListing::query()->firstOrFail();
    $this->put(route('admin.job-listings.update', $saved), $listing + ['sort_order' => ''])->assertSessionHasNoErrors()->assertRedirect();
    $this->post(route('admin.job-listings.store'), $listing + ['sort_order' => 99999999999])->assertSessionHasErrors('sort_order');

    expect($saved->fresh()->sort_order)->toBe(0);
});

it('refuses a criterion for a department that does not exist', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->post(route('admin.evaluations.criteria.store'), ['name' => 'Speed', 'weight' => 10, 'department_id' => 999999])
        ->assertSessionHasErrors('department_id');
});

it('shows who owes an advance after they have left, and never drops an open advance off the list', function () {
    [, $left] = staffMember(employee: ['full_name' => 'Gone Person', 'status' => 'former']);
    insertRow('salary_advances', ['employee_id' => $left->id, 'amount' => 100, 'installment' => 10, 'remaining' => 100, 'status' => 'active']);
    foreach (range(1, 55) as $i) {
        insertRow('salary_advances', ['employee_id' => $left->id, 'amount' => 5, 'installment' => 5, 'remaining' => 0, 'status' => 'settled']);
    }

    $this->actingAs(Admin::factory()->create(), 'admin')->get(route('admin.payroll.index'))
        ->assertInertia(fn ($page) => $page->has('advances', 51)->where('advances.0.status', 'active')->where('advances.0.employee', 'Gone Person'));
});

it('takes one decision on a request: a second person who still has the old page is told so', function () {
    [$account, $employee] = staffMember();
    $boss = Admin::factory()->create();
    $engine = app(ApprovalEngine::class);
    $subject = $employee;
    $approval = $engine->request($subject, 'leave', $account, ['super_admin'], 'x');
    // Two more copies of the page, both opened before anyone decided.
    $stale = ApprovalRequest::on('admin')->findOrFail($approval->id);
    $older = ApprovalRequest::on('admin')->findOrFail($approval->id);
    $engine->approve($approval, $boss);

    expect(fn () => $engine->reject($stale, $boss))->toThrow(ValidationException::class)
        ->and(fn () => $engine->cancel($older, $account))->toThrow(ValidationException::class)
        ->and(DB::connection('admin')->table('approval_requests')->where('id', $approval->id)->value('status'))->toBe('approved');
});

it('stops guessing at the meal override password after five tries', function () {
    $mother = Admin::factory()->create();
    [$other] = staffMember();
    $this->actingAs($mother, 'admin');
    $try = fn () => $this->post(route('admin.meal-management.selections.override'), ['date' => '2026-12-14', 'admin_id' => $other->id, 'status' => 'accepted', 'password' => 'wrong']);

    foreach (range(1, 5) as $i) {
        $try();
    }
    $try()->assertSessionHasErrors(['password' => 'Too many wrong passwords. Try again in 15 minute(s).']);
});
