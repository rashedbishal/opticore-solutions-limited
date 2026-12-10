<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Designation;
use App\Models\Employee;
use App\Models\EmploymentType;
use App\Support\Staff\OrgStructure;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

function hire($test, string $code, string $name, ?Department $department = null, array $extra = []): Employee
{
    return $test->org->hire(strtolower(str_replace(' ', '.', $name)).'@opticore.test', 'Secret-Pass1!', array_merge([
        'employee_code' => $code,
        'full_name' => $name,
        'department_id' => ($department ?? $test->video)->id,
        'designation_id' => $test->editor->id,
        'employment_type_id' => $test->fullTime->id,
        'joined_on' => '2026-01-05',
    ], $extra));
}

beforeEach(function () {
    $this->org = app(OrgStructure::class);
    $this->video = Department::create(['name' => 'Video']);
    $this->design = Department::create(['name' => 'Design']);
    $this->editor = Designation::create(['name' => 'Senior Video Editor']);
    $this->fullTime = EmploymentType::where('name', 'Full-time')->firstOrFail();
});

it('starts with the standard employment types', function () {
    expect(EmploymentType::orderBy('name')->pluck('name')->all())->toBe(['Contract', 'Full-time', 'Intern', 'Part-time', 'Probation']);
});

it('creates the staff login and the employee record together, with no CMS access', function () {
    $employee = hire($this, 'OPT-0001', 'Rahim Khan');

    $account = $employee->account;

    expect($account->email)->toBe('rahim.khan@opticore.test')
        ->and($account->full_access)->toBeFalse()
        ->and($account->module_permissions)->toBe([])
        ->and($account->is_super_admin)->toBeFalse()
        ->and($employee->status)->toBe('active')
        ->and($employee->department->name)->toBe('Video')
        ->and($employee->joined_on->toDateString())->toBe('2026-01-05');
});

it('rolls back the login when the employee record cannot be made', function () {
    expect(fn () => hire($this, 'OPT-0002', 'Nila Das', extra: ['department_id' => 99999]))->toThrow(QueryException::class);

    expect(Admin::where('email', 'nila.das@opticore.test')->exists())->toBeFalse();
});

it('refuses a reused employee ID, even a deleted employee\'s', function () {
    $first = hire($this, 'OPT-0003', 'Karim Ali');

    expect(fn () => hire($this, 'OPT-0003', 'Someone Else'))->toThrow(ValidationException::class);

    $first->delete();

    expect(fn () => hire($this, 'OPT-0003', 'Another One'))->toThrow(ValidationException::class);
    expect(Admin::where('email', 'someone.else@opticore.test')->exists())->toBeFalse();
});

it('keeps the NID and birth date encrypted in the database', function () {
    $employee = hire($this, 'OPT-0004', 'Sadia Noor', extra: ['nid' => '1234567890123', 'date_of_birth' => '1994-03-12']);

    $raw = DB::connection('admin')->table('employees')->where('id', $employee->id)->first();

    expect($raw->nid)->not->toContain('1234567890123')
        ->and($raw->date_of_birth)->not->toContain('1994')
        ->and($employee->fresh()->nid)->toBe('1234567890123')
        ->and($employee->fresh()->date_of_birth)->toBe('1994-03-12')
        ->and(array_key_exists('nid', $employee->fresh()->toArray()))->toBeFalse();
});

it('does not copy personal details into the change history', function () {
    $employee = hire($this, 'OPT-0005', 'Mina Roy', extra: ['nid' => '999', 'phone' => '01700000000']);
    $employee->update(['nid' => '888']);

    $logs = AuditLog::on('admin')->where('auditable_id', (string) $employee->id)->get();
    $all = json_encode($logs->map(fn ($l) => [$l->old_values, $l->new_values]));

    expect($logs->pluck('action')->all())->toContain('created', 'updated')
        ->and($all)->not->toContain('999')->not->toContain('888')->not->toContain('01700000000');
});

describe('team leaders', function () {
    it('makes someone from the department its Team Leader', function () {
        $karim = hire($this, 'OPT-0010', 'Karim');

        $this->org->assignTeamLeader($this->video, $karim);

        expect($this->video->refresh()->teamLeader->is($karim))->toBeTrue()
            ->and($karim->isTeamLeader())->toBeTrue();
    });

    it('refuses a Team Leader from another department or one who has left', function () {
        $designer = hire($this, 'OPT-0011', 'Tania', $this->design);
        expect(fn () => $this->org->assignTeamLeader($this->video, $designer))->toThrow(ValidationException::class);

        $left = hire($this, 'OPT-0012', 'Rafi');
        $left->update(['status' => 'former']);
        expect(fn () => $this->org->assignTeamLeader($this->video, $left))->toThrow(ValidationException::class);
    });

    it('lets one person lead several departments', function () {
        $boss = hire($this, 'OPT-0013', 'Boss');
        $boss->update(['department_id' => $this->video->id]);
        $this->org->assignTeamLeader($this->video, $boss);
        $boss->update(['department_id' => $this->design->id]);
        $this->org->assignTeamLeader($this->design, $boss);

        expect($boss->ledDepartments()->count())->toBe(2);
    });

    it('replaces the Team Leader of a department', function () {
        $a = hire($this, 'OPT-0014', 'Alpha');
        $b = hire($this, 'OPT-0015', 'Beta');
        $this->org->assignTeamLeader($this->video, $a);
        $this->org->assignTeamLeader($this->video, $b);

        expect($this->video->refresh()->team_leader_employee_id)->toBe($b->id)
            ->and($a->isTeamLeader())->toBeFalse();
    });
});

describe('who reports to whom', function () {
    beforeEach(function () {
        $this->lead = hire($this, 'OPT-0020', 'Lead');
        $this->nila = hire($this, 'OPT-0021', 'Nila');
        $this->tom = hire($this, 'OPT-0022', 'Tom');
    });

    it('sets and clears the direct manager', function () {
        $this->org->setManager($this->nila, $this->lead);
        expect($this->nila->refresh()->manager->is($this->lead))->toBeTrue()
            ->and($this->lead->directReports()->pluck('id')->all())->toBe([$this->nila->id]);

        $this->org->setManager($this->nila, null);
        expect($this->nila->refresh()->reports_to_employee_id)->toBeNull();
    });

    it('refuses to report to yourself or to create a loop', function () {
        expect(fn () => $this->org->setManager($this->nila, $this->nila))->toThrow(ValidationException::class);

        $this->org->setManager($this->nila, $this->lead);
        $this->org->setManager($this->tom, $this->nila);

        expect(fn () => $this->org->setManager($this->lead, $this->tom))->toThrow(ValidationException::class)
            ->and($this->lead->refresh()->reports_to_employee_id)->toBeNull();
    });

    it('keeps secondary managers apart from the direct one and from yourself', function () {
        $this->org->setManager($this->nila, $this->lead);

        $this->org->setSecondaryManagers($this->nila, [$this->tom]);
        expect($this->nila->secondaryManagers()->pluck('employees.id')->all())->toBe([$this->tom->id]);

        expect(fn () => $this->org->setSecondaryManagers($this->nila, [$this->lead]))->toThrow(ValidationException::class);
        expect(fn () => $this->org->setSecondaryManagers($this->nila, [$this->nila]))->toThrow(ValidationException::class);

        $this->org->setSecondaryManagers($this->nila, []);
        expect($this->nila->secondaryManagers()->count())->toBe(0);
    });

    it('sends leave to the direct manager, and a Team Leader\'s leave to a Super Admin', function () {
        $this->org->setManager($this->nila, $this->lead);
        $this->org->assignTeamLeader($this->video, $this->lead);

        expect($this->org->leaveApprover($this->nila)?->is($this->lead))->toBeTrue()
            ->and($this->org->leaveApprover($this->lead))->toBeNull()
            ->and($this->org->leaveApprover($this->tom))->toBeNull(); // no manager set yet
    });
});

it('keeps staff data in the admin database, not the client one', function () {
    hire($this, 'OPT-0030', 'Zed');

    expect(Employee::on('admin')->count())->toBe(1)
        ->and(Schema::connection('pgsql')->hasTable('employees'))->toBeFalse();
});
