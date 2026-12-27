<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * An employee's HR record. Lives in the admin database beside the staff
 * account (`admin_id`). The mother admin and Super Admins have none.
 *
 * @property int $id
 * @property int $admin_id
 * @property string $employee_code
 * @property string $full_name
 * @property string|null $date_of_birth Encrypted at rest.
 * @property string|null $nid Encrypted at rest.
 * @property int $department_id
 * @property int $designation_id
 * @property int $employment_type_id
 * @property int|null $reports_to_employee_id
 * @property Carbon $joined_on
 * @property Carbon|null $probation_ends_on
 * @property Carbon|null $contract_ends_on
 * @property int|null $skill_level
 * @property Carbon|null $last_seen_at
 * @property string|null $presence_override
 * @property string|null $skills
 * @property string $status active|offboarding|former
 */
class Employee extends Model
{
    use Auditable, SoftDeletes;

    protected $connection = 'admin';

    protected $guarded = [];

    /** Never shown in the change history; the encrypted columns are also redacted. */
    protected array $auditExclude = ['date_of_birth', 'nid', 'bank_account_number', 'phone', 'personal_email', 'present_address', 'permanent_address'];

    protected $hidden = ['date_of_birth', 'nid', 'bank_account_number', 'payslip_password'];

    /**
     * People in any of these departments, as their main one or an extra one (ORG-08).
     *
     * @param  Builder<Employee>  $query
     * @param  iterable<int, int>  $ids
     */
    public function scopeInDepartments(Builder $query, iterable $ids): void
    {
        $ids = collect($ids)->all();

        $query->where(fn (Builder $q) => $q->whereIn('employees.department_id', $ids)->orWhereExists(
            fn ($sub) => $sub->from('employee_departments')->whereColumn('employee_departments.employee_id', 'employees.id')->whereIn('employee_departments.department_id', $ids),
        ));
    }

    /**
     * Their own weekly off days, or the company's (0 = Sunday ... 6 = Saturday).
     *
     * @return array<int, int>
     */
    public function offDays(): array
    {
        // (an empty list is no choice at all, so the company's days apply: it never means "no weekly off day")
        return $this->weekly_off_days ?: AttendanceSetting::current()->weekly_off_days;
    }

    /**
     * @return array<int, int> the main department first
     */
    public function departmentIds(): array
    {
        $extra = DB::connection('admin')->table('employee_departments')->where('employee_id', $this->id)->pluck('department_id');

        return $extra->prepend($this->department_id)->map(fn ($id): int => (int) $id)->unique()->values()->all();
    }

    protected function casts(): array
    {
        return [
            'payslip_password' => 'encrypted',
            'weekly_off_days' => 'array',
            'date_of_birth' => 'encrypted',
            'nid' => 'encrypted',
            'bank_account_number' => 'encrypted',
            'joined_on' => 'date',
            'probation_ends_on' => 'date',
            'contract_ends_on' => 'date',
            'last_seen_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'admin_id');
    }

    /**
     * @return BelongsTo<Department, $this>
     */
    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class)->withTrashed();
    }

    /**
     * @return BelongsTo<Designation, $this>
     */
    public function designation(): BelongsTo
    {
        return $this->belongsTo(Designation::class)->withTrashed();
    }

    /**
     * @return BelongsTo<EmploymentType, $this>
     */
    public function employmentType(): BelongsTo
    {
        return $this->belongsTo(EmploymentType::class)->withTrashed();
    }

    /**
     * The direct manager (the one who approves leave, Tier 0 ORG-15).
     *
     * @return BelongsTo<Employee, $this>
     */
    public function manager(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reports_to_employee_id');
    }

    /**
     * @return HasMany<Employee, $this>
     */
    public function directReports(): HasMany
    {
        return $this->hasMany(self::class, 'reports_to_employee_id');
    }

    /**
     * Extra managers besides the direct one.
     *
     * @return BelongsToMany<Employee, $this>
     */
    public function secondaryManagers(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'employee_secondary_managers', 'employee_id', 'manager_employee_id');
    }

    /**
     * Departments this employee is the Team Leader of.
     *
     * @return HasMany<Department, $this>
     */
    public function ledDepartments(): HasMany
    {
        return $this->hasMany(Department::class, 'team_leader_employee_id');
    }

    protected static function booted(): void
    {
        static::created(fn (Employee $employee) => EmploymentEvent::recordFor($employee));
        static::updated(fn (Employee $employee) => EmploymentEvent::recordFor($employee));
    }

    /**
     * @return HasMany<EmploymentEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(EmploymentEvent::class)->orderByDesc('happened_on')->orderByDesc('id');
    }

    /**
     * @return HasMany<Offboarding, $this>
     */
    public function offboardings(): HasMany
    {
        return $this->hasMany(Offboarding::class)->latest();
    }

    /**
     * online, on break (from the attendance clock), busy, away or offline. Busy and away are the person's own choice
     * and only count while they are actually there.
     */
    public function presence(): string
    {
        if ($this->last_seen_at === null || $this->last_seen_at->lt(now()->subMinutes(5))) {
            return 'offline';
        }

        if ($this->presence_override !== null) {
            return $this->presence_override;
        }

        // Out on a break from the attendance clock: shown instead of "online".
        $onBreak = AttendanceBreak::query()->whereNull('ended_at')
            ->whereIn('attendance_record_id', AttendanceRecord::query()->where('employee_id', $this->id)->whereNull('ended_at')->select('id'))->exists();

        return $onBreak ? 'on break' : 'online';
    }

    public function isTeamLeader(): bool
    {
        return $this->ledDepartments()->exists();
    }
}
