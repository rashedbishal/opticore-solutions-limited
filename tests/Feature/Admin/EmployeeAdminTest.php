<?php

use App\Models\Admin;
use App\Models\Department;
use App\Models\Designation;
use App\Models\Employee;
use App\Models\EmploymentType;
use App\Support\Staff\OrgStructure;
use Inertia\Testing\AssertableInertia as Assert;

function hr($test)
{
    $test->flushSession();

    return $test->actingAs($test->hr, 'admin');
}

function employeePayload($test, array $overrides = []): array
{
    return array_merge([
        'email' => 'rahim.khan@opticore.test',
        'password' => 'Secret-Pass1!x',
        'employee_code' => 'OPT-0100',
        'full_name' => 'Rahim Khan',
        'department_id' => $test->video->id,
        'designation_id' => $test->editor->id,
        'employment_type_id' => $test->fullTime->id,
        'joined_on' => '2026-01-05',
    ], $overrides);
}

beforeEach(function () {
    $this->hr = Admin::factory()->withPermissions(['employees', 'employees.accounts', 'employees.discipline'])->create(['name' => 'HR Head']);
    $this->video = Department::create(['name' => 'Video']);
    $this->design = Department::create(['name' => 'Design']);
    $this->editor = Designation::create(['name' => 'Editor']);
    $this->fullTime = EmploymentType::where('name', 'Full-time')->firstOrFail();
    $this->org = app(OrgStructure::class);
});

it('keeps every employee screen away from guests and from staff without the permission', function () {
    $employee = $this->org->hire('a@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-1', 'full_name' => 'A', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

    $this->get(route('admin.employees.index'))->assertRedirect(route('admin.login'));

    $other = Admin::factory()->withPermissions(['blogs'])->create();
    $calls = [
        ['get', route('admin.employees.index')],
        ['get', route('admin.employees.create')],
        ['post', route('admin.employees.store')],
        ['get', route('admin.employees.edit', $employee)],
        ['put', route('admin.employees.update', $employee)],
        ['get', route('admin.employees.setup.index')],
        ['post', route('admin.employees.setup.departments.store')],
        ['put', route('admin.employees.setup.departments.update', $this->video)],
        ['delete', route('admin.employees.setup.departments.destroy', $this->design)],
        ['post', route('admin.employees.setup.designations.store')],
        ['post', route('admin.employees.setup.employment-types.store')],
    ];

    foreach ($calls as [$method, $url]) {
        $other->refresh();
        $this->flushSession();
        $this->actingAs($other, 'admin')->{$method}($url)->assertForbidden();
    }
});

it('lists employees and filters by department', function () {
    $this->org->hire('a@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-1', 'full_name' => 'Alpha', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);
    $this->org->hire('b@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-2', 'full_name' => 'Beta', 'department_id' => $this->design->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

    hr($this)->get(route('admin.employees.index'))->assertInertia(fn (Assert $p) => $p->component('Admin/Employee/Index')->has('employees', 2));
    hr($this)->get(route('admin.employees.index', ['department' => $this->design->id]))->assertInertia(fn (Assert $p) => $p->has('employees', 1)->where('employees.0.name', 'Beta'));
});

it('hires an employee with a login and sets their managers', function () {
    $boss = $this->org->hire('boss@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-9', 'full_name' => 'Boss', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);
    $peer = $this->org->hire('peer@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-8', 'full_name' => 'Peer', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

    hr($this)->post(route('admin.employees.store'), employeePayload($this, [
        'nid' => '1234567890123', 'date_of_birth' => '1994-03-12',
        'reports_to_employee_id' => $boss->id, 'secondary_manager_ids' => [$peer->id],
    ]))->assertRedirect();

    $employee = Employee::where('employee_code', 'OPT-0100')->firstOrFail();

    expect($employee->account->email)->toBe('rahim.khan@opticore.test')
        ->and($employee->account->full_access)->toBeFalse()
        ->and($employee->manager->is($boss))->toBeTrue()
        ->and($employee->secondaryManagers->pluck('id')->all())->toBe([$peer->id])
        ->and($employee->nid)->toBe('1234567890123');
});

it('refuses bad hiring data and creates nothing', function (array $overrides, string $field) {
    hr($this)->post(route('admin.employees.store'), employeePayload($this, $overrides))->assertSessionHasErrors($field);

    expect(Employee::count())->toBe(0)
        ->and(Admin::where('email', 'rahim.khan@opticore.test')->exists())->toBeFalse();
})->with([
    'weak password' => [['password' => 'short'], 'password'],
    'bad email' => [['email' => 'nope'], 'email'],
    'no department' => [['department_id' => 99999], 'department_id'],
    'no employee id' => [['employee_code' => ''], 'employee_code'],
    'future birth date' => [['date_of_birth' => '2999-01-01'], 'date_of_birth'],
    'probation before joining' => [['probation_ends_on' => '2025-01-01'], 'probation_ends_on'],
    'unknown blood group' => [['blood_group' => 'Z+'], 'blood_group'],
]);

it('refuses a reused email or employee ID', function () {
    hr($this)->post(route('admin.employees.store'), employeePayload($this))->assertRedirect();

    hr($this)->post(route('admin.employees.store'), employeePayload($this, ['employee_code' => 'OPT-0200']))->assertSessionHasErrors('email');
    hr($this)->post(route('admin.employees.store'), employeePayload($this, ['email' => 'other@opticore.test']))->assertSessionHasErrors('employee_code');
});

it('opens an employee for editing without ever sending the full NID', function () {
    hr($this)->post(route('admin.employees.store'), employeePayload($this, ['nid' => '1234567890123']));
    $employee = Employee::firstOrFail();

    hr($this)->get(route('admin.employees.edit', $employee))
        ->assertInertia(fn (Assert $p) => $p->component('Admin/Employee/Form')->where('employee.nid_hint', '••••0123')->missing('employee.nid'));

    expect(json_encode(hr($this)->get(route('admin.employees.edit', $employee))->original->getData()))->not->toContain('1234567890123');
});

it('updates the profile and keeps the saved NID when the field is left empty', function () {
    hr($this)->post(route('admin.employees.store'), employeePayload($this, ['nid' => '1234567890123']));
    $employee = Employee::firstOrFail();

    $payload = employeePayload($this, ['full_name' => 'Rahim K. Khan', 'phone' => '01711111111', 'nid' => '']);
    unset($payload['email'], $payload['password']);

    hr($this)->put(route('admin.employees.update', $employee), $payload)->assertSessionHas('success');

    $employee->refresh();

    expect($employee->full_name)->toBe('Rahim K. Khan')
        ->and($employee->account->name)->toBe('Rahim K. Khan')
        ->and($employee->nid)->toBe('1234567890123')
        ->and($employee->phone)->toBe('01711111111');

    $payload['nid'] = '999888777';
    hr($this)->put(route('admin.employees.update', $employee), $payload);
    expect($employee->refresh()->nid)->toBe('999888777');
});

it('refuses a reporting loop on edit', function () {
    $a = $this->org->hire('a@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-1', 'full_name' => 'A', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);
    $b = $this->org->hire('b@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-2', 'full_name' => 'B', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);
    $this->org->setManager($b, $a);

    hr($this)->put(route('admin.employees.update', $a), employeePayload($this, ['employee_code' => 'OPT-1', 'full_name' => 'A', 'reports_to_employee_id' => $b->id]))
        ->assertSessionHasErrors('reports_to');

    expect($a->refresh()->reports_to_employee_id)->toBeNull();
});

it('will not move a Team Leader out of the department they lead', function () {
    $lead = $this->org->hire('l@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-5', 'full_name' => 'Lead', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);
    $this->org->assignTeamLeader($this->video, $lead);

    hr($this)->put(route('admin.employees.update', $lead), employeePayload($this, ['employee_code' => 'OPT-5', 'full_name' => 'Lead', 'department_id' => $this->design->id]))
        ->assertSessionHasErrors('department_id');

    expect($lead->refresh()->department_id)->toBe($this->video->id);
});

describe('organisation set-up', function () {
    it('shows departments with their leader candidates', function () {
        $lead = $this->org->hire('l@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-5', 'full_name' => 'Lead', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

        hr($this)->get(route('admin.employees.setup.index'))->assertInertia(fn (Assert $p) => $p
            ->component('Admin/Organisation/Index')
            ->has('departments', 2)
            ->where('departments.1.candidates.0.name', 'Lead')
            ->has('employmentTypes', 5));
    });

    it('adds a department, then names its Team Leader', function () {
        hr($this)->post(route('admin.employees.setup.departments.store'), ['name' => 'Animation'])->assertSessionHas('success');
        $animation = Department::where('name', 'Animation')->firstOrFail();
        $lead = $this->org->hire('l@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-6', 'full_name' => 'Anim Lead', 'department_id' => $animation->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

        hr($this)->put(route('admin.employees.setup.departments.update', $animation), ['name' => 'Animation', 'is_active' => true, 'team_leader_employee_id' => $lead->id])->assertSessionHas('success');

        expect($animation->refresh()->team_leader_employee_id)->toBe($lead->id);
    });

    it('refuses a Team Leader from another department', function () {
        $designer = $this->org->hire('d@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-7', 'full_name' => 'Designer', 'department_id' => $this->design->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

        hr($this)->put(route('admin.employees.setup.departments.update', $this->video), ['name' => 'Video', 'is_active' => true, 'team_leader_employee_id' => $designer->id])
            ->assertSessionHasErrors('team_leader');
    });

    it('refuses duplicate names', function () {
        hr($this)->post(route('admin.employees.setup.departments.store'), ['name' => 'Video'])->assertSessionHasErrors('name');
        hr($this)->post(route('admin.employees.setup.designations.store'), ['name' => 'Editor'])->assertSessionHasErrors('name');
        hr($this)->post(route('admin.employees.setup.employment-types.store'), ['name' => 'Full-time'])->assertSessionHasErrors('name');
    });

    it('adds and renames job titles and employment types', function () {
        hr($this)->post(route('admin.employees.setup.designations.store'), ['name' => 'Colourist'])->assertSessionHas('success');
        $title = Designation::where('name', 'Colourist')->firstOrFail();
        hr($this)->put(route('admin.employees.setup.designations.update', $title), ['name' => 'Senior Colourist']);
        expect($title->refresh()->name)->toBe('Senior Colourist');

        hr($this)->post(route('admin.employees.setup.employment-types.store'), ['name' => 'Freelance retainer'])->assertSessionHas('success');
        expect(EmploymentType::where('name', 'Freelance retainer')->exists())->toBeTrue();
    });

    it('deletes only what nobody uses', function () {
        $this->org->hire('a@opticore.test', 'Secret-Pass1!', ['employee_code' => 'OPT-1', 'full_name' => 'A', 'department_id' => $this->video->id, 'designation_id' => $this->editor->id, 'employment_type_id' => $this->fullTime->id, 'joined_on' => '2026-01-01']);

        hr($this)->delete(route('admin.employees.setup.departments.destroy', $this->video))->assertSessionHasErrors('delete');
        hr($this)->delete(route('admin.employees.setup.designations.destroy', $this->editor))->assertSessionHasErrors('delete');
        hr($this)->delete(route('admin.employees.setup.employment-types.destroy', $this->fullTime))->assertSessionHasErrors('delete');
        expect(Department::count())->toBe(2);

        hr($this)->delete(route('admin.employees.setup.departments.destroy', $this->design))->assertSessionHas('success');
        expect(Department::count())->toBe(1);
    });
});
