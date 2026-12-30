<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Contracts\Translation\Translator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Validator as Validation;
use Symfony\Component\HttpFoundation\Response;

/**
 * Plain wording for the validation messages the CMS shows.
 *
 * Laravel's own texts talk to programmers ("The office start field must match the format H:i", "The department id field
 * is required"). For the CMS pages only (this runs inside the admin route group, not on the public website or the staff
 * portal) the messages and field names below replace them. A form that passes its own message or field name for the
 * same thing keeps it: only the gaps are filled.
 */
class PlainAdminMessages
{
    /** What each rule says, whatever the field. */
    public const MESSAGES = [
        'date_format' => 'Enter a valid :attribute.',
        'after' => 'The :attribute must be later than the :date.',
        'after_or_equal' => 'The :attribute must not be before the :date.',
        'before' => 'The :attribute must be earlier than the :date.',
        'before_or_equal' => 'The :attribute must not be after the :date.',
        'integer' => 'The :attribute must be a whole number.',
        'max' => [
            'numeric' => 'The :attribute can be at most :max.',
            'string' => 'The :attribute is too long: at most :max characters.',
            'array' => 'Choose at most :max for the :attribute.',
        ],
        'min' => [
            'numeric' => 'The :attribute must be at least :min.',
            'string' => 'The :attribute is too short: at least :min characters.',
            'array' => 'Choose at least :min for the :attribute.',
        ],
        'between' => [
            'numeric' => 'The :attribute must be between :min and :max.',
        ],
        'unique' => 'That :attribute is already in use.',
        'period.regex' => 'Use a month like 2026-11.',
    ];

    /** Fields that hold a time of day / a calendar date: the message shows how to write them. */
    private const TIMES = ['office_start', 'office_end', 'half_day_after', 'accept_start_time', 'lock_time'];

    private const DATES = ['holiday_on', 'work_date', 'issued_on', 'from_date', 'to_date', 'start_date', 'end_date', 'date'];

    /** What each field is called to the person (the form's label, not the column). */
    public const ATTRIBUTES = [
        'employee_id' => 'employee',
        'employee_ids' => 'employees',
        'department_id' => 'department',
        'designation_id' => 'designation',
        'employment_type_id' => 'employment type',
        'leave_type_id' => 'leave type',
        'admin_id' => 'person',
        'ids' => 'selection',
        'holiday_on' => 'holiday date',
        'work_date' => 'date',
        'issued_on' => 'issue date',
        'from_date' => 'start date',
        'to_date' => 'end date',
        'office_start' => 'office start time',
        'office_end' => 'office end time',
        'half_day_after' => 'half-day time',
        'accept_start_time' => 'opening time',
        'lock_time' => 'closing time',
        'weekly_holiday_day' => 'weekly holiday',
        'period' => 'month',
        'contract_ends_on' => 'contract end date',
        'joined_on' => 'joining date',
        'probation_ends_on' => 'probation end date',
        'notice_given_on' => 'notice date',
        'department_ids' => 'departments',
        'department_ids.*' => 'department',
        'employee_ids.*' => 'employee',
        'ids.*' => 'selected person',
        'secondary_manager_ids' => 'secondary managers',
        'secondary_manager_ids.*' => 'secondary manager',
        'reports_to_employee_id' => 'reports-to person',
        'team_leader_employee_id' => 'team leader',
        'marker_employee_id' => 'person to mark',
        'joining_template_id' => 'joining template',
        'permissions.*' => 'permission',
        'roles.*' => 'role',
        'section_roles.*' => 'section role',
        'unassigned_lead_source_ids' => 'lead sources',
        'unassigned_lead_source_ids.*' => 'lead source',
        'weekly_off_days.*' => 'weekly off day',
        'days.*' => 'day',
        'grace_minutes' => 'late-after minutes',
        'break_minutes' => 'break allowed minutes',
        'lates_per_deducted_day' => 'late days that cost one day\'s pay',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        Validator::resolver(fn (Translator $translator, array $data, array $rules, array $messages, array $attributes) => new Validation(
            $translator,
            $data,
            $rules,
            $messages + $this->formatMessages() + self::MESSAGES,
            $attributes + self::ATTRIBUTES,
        ));

        return $next($request);
    }

    /**
     * @return array<string, string>
     */
    private function formatMessages(): array
    {
        $messages = [];

        foreach (self::TIMES as $field) {
            $messages[$field.'.date_format'] = 'Enter the :attribute as a time like 09:30.';
        }

        foreach (self::DATES as $field) {
            $messages[$field.'.date_format'] = 'Enter the :attribute as a date like 2026-11-30.';
        }

        return $messages;
    }
}
