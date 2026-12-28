<?php

namespace App\Support\Staff;

use App\Models\Admin;
use App\Models\Department;
use App\Models\Employee;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Rules for the company structure and who reports to whom.
 *
 * Decisions encoded here (Tier 0 ORG-*): departments are one level; each has one
 * Team Leader, who must work in it; one person may lead several departments;
 * an employee has one direct manager plus optional secondary managers;
 * a Team Leader's own leave goes to a Super Admin, anyone else's to their
 * direct manager. Staff accounts are created by a Super Admin or the mother
 * admin (HR-05), never by self-registration.
 */
class OrgStructure
{
    /**
     * Create the staff login and the employee record together. The login starts
     * with no CMS permissions; a Super Admin grants those separately.
     *
     * @param  array<string, mixed>  $profile  employee_code, full_name, department_id, designation_id, employment_type_id, joined_on and optional personal fields
     */
    public function hire(string $email, string $password, array $profile): Employee
    {
        return DB::connection('admin')->transaction(function () use ($email, $password, $profile): Employee {
            $this->assertCodeFree((string) $profile['employee_code']);

            $account = Admin::create([
                'name' => $profile['full_name'],
                'email' => $email,
                'password' => $password,
                'full_access' => false,
                'module_permissions' => [],
            ]);

            /** @var Employee $employee */
            $employee = Employee::create($profile + ['admin_id' => $account->getKey(), 'status' => 'active']);

            return $employee;
        });
    }

    /**
     * Make an employee the Team Leader of a department. They must work in it.
     */
    public function assignTeamLeader(Department $department, Employee $employee): Department
    {
        if ($employee->department_id !== $department->id) {
            throw ValidationException::withMessages(['team_leader' => 'A Team Leader must work in the department they lead.']);
        }

        if ($employee->status !== 'active' || $employee->account?->disabled_at !== null) {
            throw ValidationException::withMessages(['team_leader' => 'Only an active employee whose login is on can be a Team Leader.']);
        }

        $department->update(['team_leader_employee_id' => $employee->id]);

        return $department;
    }

    /**
     * Set the direct manager (or none). Nobody can report to themselves or to
     * someone who already reports up to them.
     */
    public function setManager(Employee $employee, ?Employee $manager): Employee
    {
        if ($manager !== null) {
            if ($manager->is($employee)) {
                throw ValidationException::withMessages(['reports_to' => 'Nobody can report to themselves.']);
            }

            if ($this->reportsUpTo($manager, $employee)) {
                throw ValidationException::withMessages(['reports_to' => 'That would make a loop: the chosen manager already reports to this employee.']);
            }
        }

        // Nothing to do (and no "reports to nobody" history line) when the manager is already this one.
        if ($employee->reports_to_employee_id !== $manager?->id) {
            $employee->update(['reports_to_employee_id' => $manager?->id]);
        }

        return $employee;
    }

    /**
     * Replace the extra managers. Not the employee, not the direct manager.
     *
     * @param  array<int, Employee>  $managers
     */
    public function setSecondaryManagers(Employee $employee, array $managers): Employee
    {
        $ids = collect($managers)->map(fn (Employee $m): int => $m->id)->unique()->values();

        if ($ids->contains($employee->id)) {
            throw ValidationException::withMessages(['secondary_managers' => 'Nobody can be their own secondary manager.']);
        }

        if ($employee->reports_to_employee_id !== null && $ids->contains($employee->reports_to_employee_id)) {
            throw ValidationException::withMessages(['secondary_managers' => 'The direct manager is already the manager; choose someone else.']);
        }

        $employee->secondaryManagers()->sync($ids->all());

        return $employee;
    }

    /**
     * Who approves this employee's leave: their direct manager, or null when it
     * goes to a Super Admin (Team Leaders, and anyone with no manager).
     */
    public function leaveApprover(Employee $employee): ?Employee
    {
        if ($employee->isTeamLeader()) {
            return null;
        }

        return $employee->manager;
    }

    private function reportsUpTo(Employee $start, Employee $target): bool
    {
        $seen = [];
        $current = $start;

        while ($current->reports_to_employee_id !== null && ! in_array($current->id, $seen, true)) {
            $seen[] = $current->id;

            if ($current->reports_to_employee_id === $target->id) {
                return true;
            }

            $current = $current->manager;

            if ($current === null) {
                return false;
            }
        }

        return false;
    }

    private function assertCodeFree(string $code): void
    {
        if (Employee::withTrashed()->where('employee_code', $code)->exists()) {
            throw ValidationException::withMessages(['employee_code' => 'That employee ID is already used.']);
        }
    }
}
