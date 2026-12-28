<?php

namespace App\Support\Staff;

use App\Models\Admin;
use App\Models\Employee;
use App\Models\Offboarding as OffboardingRecord;
use App\Models\OffboardingItem;
use App\Models\OffboardingTemplate;
use App\Support\Deferred\DeferredWork;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Leaving the company (Tier 2 HR-16 to HR-20). One workflow for resignation and
 * termination: HR starts it, the checklist is ticked off, and completing it marks
 * the employee as left and switches off their login at once.
 */
class Offboarding
{
    /**
     * Start leaving for an active employee. The last working day defaults to the
     * notice date plus the notice period of their employment type.
     */
    public function start(Employee $employee, string $type, ?string $reason, CarbonInterface $noticeGivenOn, ?CarbonInterface $lastWorkingDay, ?Admin $by): OffboardingRecord
    {
        if ($employee->status !== 'active') {
            throw ValidationException::withMessages(['employee' => 'Only an active employee can start leaving.']);
        }

        $lastDay = $lastWorkingDay ?? $noticeGivenOn->copy()->addDays($employee->employmentType->notice_period_days);

        if ($lastDay->toDateString() < $noticeGivenOn->toDateString()) {
            throw ValidationException::withMessages(['last_working_day' => 'The last working day cannot be before the notice date.']);
        }

        return DB::connection('admin')->transaction(function () use ($employee, $type, $reason, $noticeGivenOn, $lastDay, $by): OffboardingRecord {
            // Checked again with the row held: two presses at once start one leaving process.
            if (Employee::query()->whereKey($employee->id)->lockForUpdate()->value('status') !== 'active') {
                throw ValidationException::withMessages(['employee' => 'Only an active employee can start leaving.']);
            }

            /** @var OffboardingRecord $record */
            $record = $employee->offboardings()->create([
                'type' => $type,
                'reason' => $reason,
                'notice_given_on' => $noticeGivenOn->toDateString(),
                'last_working_day' => $lastDay->toDateString(),
                'status' => 'open',
                'started_by_admin_id' => $by?->getKey(),
                'started_by_name' => $by?->name,
            ]);

            OffboardingTemplate::query()->where('is_active', true)->orderBy('sort_order')->orderBy('id')->get()
                ->each(fn (OffboardingTemplate $t, int $i) => $record->items()->create(['title' => $t->title, 'sort_order' => $i + 1]));

            $employee->update(['status' => 'offboarding']);

            return $record;
        });
    }

    public function tick(OffboardingItem $item, bool $done, ?string $note, ?Admin $by): OffboardingItem
    {
        if (! $item->offboarding->isOpen()) {
            throw ValidationException::withMessages(['item' => 'This leaving process is closed.']);
        }

        $item->update([
            'done_at' => $done ? now() : null,
            'done_by_name' => $done ? $by?->name : null,
            'note' => $note,
        ]);

        return $item;
    }

    /**
     * Change your mind before the last step: the employee stays.
     */
    public function cancel(OffboardingRecord $record): OffboardingRecord
    {
        if (! $record->isOpen()) {
            throw ValidationException::withMessages(['offboarding' => 'This leaving process is already closed.']);
        }

        DB::connection('admin')->transaction(function () use ($record): void {
            $record->update(['status' => 'cancelled']);
            $record->employee->update(['status' => 'active']);
        });

        return $record;
    }

    /**
     * Finish: every step ticked, nobody left leading or reporting to them.
     * Marks the employee as left, and switches off their login and tokens.
     */
    public function complete(OffboardingRecord $record, ?string $closingNote): OffboardingRecord
    {
        if (! $record->isOpen()) {
            throw ValidationException::withMessages(['offboarding' => 'This leaving process is already closed.']);
        }

        $employee = $record->employee;
        $problems = [];

        // Completing switches the login off, so it waits for the last working day. (Suspend locks someone out sooner.)
        if ($record->last_working_day->toDateString() > now('Asia/Dhaka')->toDateString()) {
            $problems[] = "Their last working day is {$record->last_working_day->format('d M Y')}. This can be completed from that day. To stop them signing in sooner, suspend the account.";
        }

        $undone = $record->items()->whereNull('done_at')->count();
        if ($undone > 0) {
            $problems[] = "{$undone} checklist step(s) are not done yet.";
        }

        $led = $employee->ledDepartments()->pluck('name')->all();
        if ($led !== []) {
            $problems[] = 'They are the Team Leader of '.implode(', ', $led).'. Choose another Team Leader first.';
        }

        $reports = $employee->directReports()->where('status', '!=', 'former')->pluck('full_name')->all();
        if ($reports !== []) {
            $problems[] = 'These people still report to them: '.implode(', ', $reports).'. Change who they report to first.';
        }

        if ($problems !== []) {
            throw ValidationException::withMessages(['offboarding' => $problems]);
        }

        DB::connection('admin')->transaction(function () use ($record, $employee, $closingNote): void {
            $record->update(['status' => 'completed', 'completed_at' => now(), 'closing_note' => $closingNote]);
            $employee->update(['status' => 'former']);

            $account = $employee->account;
            $account->forceFill(['disabled_at' => now(), 'remember_token' => null])->save();
            $account->tokens()->delete();
        });

        // Their work in the main database is released in the background (ARC-06).
        DeferredWork::queue('staff_left', ['employee_id' => $employee->id]);

        return $record;
    }
}
