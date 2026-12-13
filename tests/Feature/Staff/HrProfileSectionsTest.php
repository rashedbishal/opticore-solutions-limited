<?php

use App\Models\Admin;
use App\Models\ProfileChangeRequest;

beforeEach(function () {
    [$this->account, $this->employee] = staffMember();
    $this->hr = Admin::factory()->withPermissions(['employees'])->create();
});

it('sends qualifications, software skills and portfolio links to HR for approval', function () {
    $this->actingAs($this->account, 'admin')->post(route('staff.profile.changes'), [
        'qualifications' => 'BSc Media, 5 years editing',
        'software_skills' => 'Premiere, After Effects',
        'portfolio_links' => 'https://example.test/me',
    ])->assertRedirect();

    $change = ProfileChangeRequest::query()->firstOrFail();

    expect($change->status)->toBe('pending')
        ->and($change->changes)->toBe(['qualifications' => 'BSc Media, 5 years editing', 'software_skills' => 'Premiere, After Effects', 'portfolio_links' => 'https://example.test/me'])
        ->and($this->employee->fresh()->getAttribute('qualifications'))->toBeNull();
});

it('applies them only when HR approves', function () {
    $change = ProfileChangeRequest::create(['employee_id' => $this->employee->id, 'changes' => ['software_skills' => 'DaVinci Resolve'], 'status' => 'pending']);

    $this->actingAs($this->hr, 'admin')->post(route('admin.employees.paperwork.changes.decide', $change->id), ['approve' => true])->assertRedirect();

    expect($this->employee->fresh()->getAttribute('software_skills'))->toBe('DaVinci Resolve')
        ->and($change->fresh()->status)->toBe('approved');
});

it('leaves the profile alone when HR refuses', function () {
    $change = ProfileChangeRequest::create(['employee_id' => $this->employee->id, 'changes' => ['portfolio_links' => 'https://example.test/x'], 'status' => 'pending']);

    $this->actingAs($this->hr, 'admin')->post(route('admin.employees.paperwork.changes.decide', $change->id), ['approve' => false]);

    expect($this->employee->fresh()->getAttribute('portfolio_links'))->toBeNull()->and($change->fresh()->status)->toBe('rejected');
});

it('does not let a person approve their own change', function () {
    $own = Admin::factory()->withPermissions(['employees'])->create();
    [$ownAccount] = [$own];
    DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['admin_id' => $own->getKey()]);
    $change = ProfileChangeRequest::create(['employee_id' => $this->employee->id, 'changes' => ['qualifications' => 'x'], 'status' => 'pending']);

    $this->actingAs($ownAccount, 'admin')->post(route('admin.employees.paperwork.changes.decide', $change->id), ['approve' => true])->assertForbidden();

    expect($change->fresh()->status)->toBe('pending');
});

it('refuses text that is far too long', function () {
    $this->actingAs($this->account, 'admin')->post(route('staff.profile.changes'), ['qualifications' => str_repeat('x', 3001)])->assertSessionHasErrors('qualifications');
});

it('shows the sections to the employee on their profile', function () {
    DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['qualifications' => 'MBA', 'software_skills' => 'Figma', 'portfolio_links' => 'https://example.test/p']);

    $this->actingAs($this->account, 'admin')->get(route('staff.profile'))
        ->assertInertia(fn ($page) => $page->where('profile.qualifications', 'MBA')->where('profile.software_skills', 'Figma')->where('profile.portfolio_links', 'https://example.test/p'));
});

it('lets HR edit the sections directly on the employee form', function () {
    DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['qualifications' => 'MBA']);

    $this->actingAs($this->hr, 'admin')->get(route('admin.employees.edit', $this->employee->id))
        ->assertInertia(fn ($page) => $page->where('employee.qualifications', 'MBA'));
});
