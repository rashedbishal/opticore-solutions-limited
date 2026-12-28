<?php

namespace App\Support\Approvals;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Expense;
use App\Models\LeaveRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use LogicException;

/**
 * The shared approval engine (module M21). A request has an ordered chain of
 * steps; each step names who may decide it. The request is approved when every
 * step is approved, and rejected as soon as one is rejected.
 *
 * Rules a step can use: `super_admin`, `mother_admin`, `permission:<key>`
 * (any admin holding that module permission) and `admin:<id>`.
 *
 * Decisions that were made so far:
 * - Nobody approves their own request (PRM-17). If that would leave no one,
 *   it goes to the Super Admins (PRM-18); a Super Admin's own request goes to
 *   the mother admin; the mother admin, who has nobody above, may approve their own.
 * - The mother admin can decide any pending step; it is recorded as an override.
 * - Staff identities live in the admin database, so approvers are Admin ids
 *   with no foreign key; the request lives beside its subject's database.
 */
class ApprovalEngine
{
    /** Who each rule stands for, remembered only while a whole list is being checked. */
    private ?array $memo = null;

    /**
     * Which of these approvals the admin may decide now (approval id => true). Load them with `steps` (and, for leave,
     * `subject.employee`): the approver lists are then read once for the whole list instead of once per request.
     *
     * @param  iterable<int, ApprovalRequest>  $requests
     * @return array<string, bool>
     */
    public function decidableAmong(iterable $requests, Admin $admin): array
    {
        $this->memo = [];

        try {
            $result = [];

            foreach ($requests as $request) {
                $step = $request->steps->firstWhere('status', ApprovalStep::PENDING);
                $result[$request->id] = $step !== null && $this->canDecide($request, $step, $admin);
            }

            return $result;
        } finally {
            $this->memo = null;
        }
    }

    /**
     * @param  array<int, string>  $rules  One rule per step, in order.
     * @param  array<string, mixed>  $payload
     */
    public function request(
        Model $subject,
        string $type,
        Admin|User|null $requester,
        array $rules,
        ?string $reason = null,
        array $payload = [],
    ): ApprovalRequest {
        if ($rules === []) {
            throw new InvalidArgumentException('An approval needs at least one step.');
        }

        foreach ($rules as $rule) {
            $this->assertValidRule($rule);
        }

        $connection = $subject->getConnectionName();

        return DB::connection($connection)->transaction(function () use ($subject, $type, $requester, $rules, $reason, $payload, $connection) {
            $request = new ApprovalRequest;
            $request->setConnection($connection);
            $request->forceFill([
                'subject_type' => $subject->getMorphClass(),
                'subject_id' => (string) $subject->getKey(),
                'type' => $type,
                'status' => ApprovalRequest::PENDING,
                'requester_type' => $requester === null ? null : ($requester instanceof Admin ? 'admin' : 'user'),
                'requester_id' => $requester?->getKey(),
                'requester_name' => $requester?->name,
                'reason' => $reason,
                'payload' => $payload === [] ? null : $payload,
            ])->save();

            foreach (array_values($rules) as $index => $rule) {
                $step = new ApprovalStep;
                $step->setConnection($connection);
                $step->forceFill([
                    'approval_request_id' => $request->id,
                    'position' => $index + 1,
                    'rule' => $rule,
                    'status' => $index === 0 ? ApprovalStep::PENDING : ApprovalStep::WAITING,
                ])->save();
            }

            return $request->load('steps');
        });
    }

    /**
     * @return Collection<int, Admin>
     */
    public function eligibleApprovers(ApprovalRequest $request, ApprovalStep $step): Collection
    {
        $requesterId = $request->requester_type === 'admin' ? $request->requester_id : null;
        $withoutRequester = fn (Collection $admins): Collection => $admins
            ->reject(fn (Admin $admin): bool => $requesterId !== null && $admin->getKey() === $requesterId)
            ->values();

        $requesterIsSuperAdmin = $requesterId !== null
            && $this->superAdmins()->contains(fn (Admin $admin): bool => $admin->getKey() === $requesterId);

        // A Super Admin's own request is never approved by another Super Admin: it
        // goes to the mother admin (PRM-17).
        $eligible = $requesterIsSuperAdmin && $step->rule === 'super_admin'
            ? collect()
            : $withoutRequester($this->resolveRule($step->rule));

        if ($eligible->isNotEmpty()) {
            return $eligible;
        }

        // Nobody can approve it (no approver, or only the requester): Super Admins,
        // unless the requester is one, in which case the mother admin.
        if (! $requesterIsSuperAdmin) {
            $eligible = $withoutRequester($this->superAdmins());

            if ($eligible->isNotEmpty()) {
                return $eligible;
            }
        }

        $eligible = $withoutRequester($this->motherAdmin());

        if ($eligible->isNotEmpty()) {
            return $eligible;
        }

        // The mother admin has nobody above, so may approve their own request.
        return $this->motherAdmin()
            ->filter(fn (Admin $admin): bool => $admin->getKey() === $requesterId)
            ->values();
    }

    public function canDecide(ApprovalRequest $request, ApprovalStep $step, Admin $admin): bool
    {
        if (! $request->isPending() || $step->status !== ApprovalStep::PENDING) {
            return false;
        }

        if ($admin->isMotherAdmin()) {
            return true;
        }

        if ($this->settlesAlone($request, $admin)) {
            return true;
        }

        if ($this->scopedPermissionAllows($request, $admin)) {
            return true;
        }

        return $this->eligibleApprovers($request, $step)->contains(fn (Admin $a): bool => $a->is($admin));
    }

    /**
     * An attendance request (a correction or field work) also goes straight to the Super Admins: one of them settles it
     * alone, without waiting for the Team Leader or HR. The usual two steps still work, and once they are done there is
     * nothing left for a Super Admin to decide. A Super Admin's own request still goes to the mother admin (PRM-17).
     */
    public function settlesAlone(ApprovalRequest $request, Admin $admin): bool
    {
        if (! str_starts_with((string) $request->type, 'attendance_')) {
            return false;
        }

        $requester = $request->requester_type === 'admin' ? $request->requester_id : null;
        $supers = $this->superAdmins();

        if (! $admin->isMotherAdmin() && ! $supers->contains(fn (Admin $a): bool => $a->is($admin))) {
            return false;
        }

        return $admin->isMotherAdmin()
            ? $requester !== $admin->getKey()
            : $requester !== $admin->getKey() && ! $supers->contains(fn (Admin $a): bool => $a->getKey() === $requester);
    }

    /**
     * A scoped permission (PRM-05) lets a person decide requests of one kind without being in the approval
     * chain: "approve leave: everyone" for any request, "approve leave: own team" only for people who report to
     * them or sit in a department they lead.
     */
    private function scopedPermissionAllows(ApprovalRequest $request, Admin $admin): bool
    {
        $subject = $request->subject;
        $base = match (true) {
            $subject instanceof LeaveRequest => 'leave.approve',
            $subject instanceof Expense => 'expenses.approve',
            default => null,
        };

        if ($base === null) {
            return false;
        }

        $scope = $admin->scopeFor($base);

        if ($scope === 'all') {
            return true;
        }

        if ($scope !== 'team') {
            return false;
        }

        $me = $admin->employee;
        $theirs = $subject->employee;

        return $me !== null && $theirs !== null && $theirs->id !== $me->id
            && ($theirs->reports_to_employee_id === $me->id
                || $theirs->secondaryManagers->contains(fn ($manager): bool => $manager->id === $me->id)
                || $theirs->department?->team_leader_employee_id === $me->id);
    }

    public function approve(ApprovalRequest $request, Admin $approver, ?string $comment = null): ApprovalRequest
    {
        return $this->decide($request, $approver, true, $comment);
    }

    public function reject(ApprovalRequest $request, Admin $approver, ?string $comment = null): ApprovalRequest
    {
        return $this->decide($request, $approver, false, $comment);
    }

    /**
     * Only the person who asked, or the mother admin, can withdraw a request.
     */
    public function cancel(ApprovalRequest $request, Admin|User $actor): ApprovalRequest
    {
        $isRequester = $request->requester_type === ($actor instanceof Admin ? 'admin' : 'user')
            && $request->requester_id === $actor->getKey();

        if (! $isRequester && ! ($actor instanceof Admin && $actor->isMotherAdmin())) {
            throw new LogicException('Only the requester or the mother admin can cancel this request.');
        }

        if (! $request->isPending()) {
            throw new LogicException('Only a pending request can be cancelled.');
        }

        DB::connection($request->getConnectionName())->transaction(function () use ($request): void {
            // Held while checked again: an approver may be deciding it at this moment.
            $request->newQuery()->whereKey($request->getKey())->lockForUpdate()->first();

            if (! $request->refresh()->isPending()) {
                throw ValidationException::withMessages(['approval' => 'Someone has just decided this request. Reload the page.']);
            }

            $request->update(['status' => ApprovalRequest::CANCELLED, 'decided_at' => now()]);
        });

        return $request;
    }

    private function decide(ApprovalRequest $request, Admin $approver, bool $approved, ?string $comment): ApprovalRequest
    {
        $connection = $request->getConnectionName();

        $looked = $request->isPending();

        return DB::connection($connection)->transaction(function () use ($request, $approver, $approved, $comment, $looked) {
            // One decision at a time: a second person waits here, then sees what the first one did.
            $request->newQuery()->whereKey($request->getKey())->lockForUpdate()->first();
            $request->refresh();
            $step = $request->steps()->where('status', ApprovalStep::PENDING)->first();

            // It looked open to this person and no longer is: a plain message, not an error page.
            if ($looked && ! $request->isPending()) {
                throw ValidationException::withMessages(['approval' => 'Someone has just decided this request. Reload the page.']);
            }

            if ($step === null || ! $this->canDecide($request, $step, $approver)) {
                throw new LogicException('This approval cannot be decided by this person right now.');
            }

            $override = $approver->isMotherAdmin()
                && ! $this->eligibleApprovers($request, $step)->contains(fn (Admin $a): bool => $a->is($approver));

            $step->update([
                'status' => $approved ? ApprovalStep::APPROVED : ApprovalStep::REJECTED,
                'decided_by_id' => $approver->getKey(),
                'decided_by_name' => $approver->name,
                'is_override' => $override,
                'comment' => $comment,
                'decided_at' => now(),
            ]);

            if (! $approved) {
                $request->update(['status' => ApprovalRequest::REJECTED, 'decided_at' => now()]);

                return $request->load('steps');
            }

            // A Super Admin's yes on an attendance request is the whole answer: the later steps are not asked.
            if ($this->settlesAlone($request, $approver)) {
                foreach ($request->steps()->where('status', ApprovalStep::WAITING)->get() as $later) {
                    $later->update([
                        'status' => ApprovalStep::APPROVED,
                        'decided_by_id' => $approver->getKey(),
                        'decided_by_name' => $approver->name,
                        'is_override' => true,
                        'decided_at' => now(),
                    ]);
                }
            }

            $next = $request->steps()->where('status', ApprovalStep::WAITING)->first();

            if ($next === null) {
                $request->update(['status' => ApprovalRequest::APPROVED, 'decided_at' => now()]);
            } else {
                $next->update(['status' => ApprovalStep::PENDING]);
            }

            return $request->load('steps');
        });
    }

    /**
     * @return Collection<int, Admin>
     */
    private function resolveRule(string $rule): Collection
    {
        return $this->remembered($rule, fn (): Collection => $this->lookUp($rule));
    }

    private function remembered(string $key, \Closure $find): Collection
    {
        if ($this->memo === null) {
            return $find();
        }

        return $this->memo[$key] ??= $find();
    }

    private function lookUp(string $rule): Collection
    {
        return match (true) {
            $rule === 'super_admin' => $this->superAdmins(),
            $rule === 'mother_admin' => $this->motherAdmin(),
            str_starts_with($rule, 'permission:') => Admin::query()
                ->where('is_super_admin', false)
                ->whereNull('disabled_at')
                ->with(['roles.permissions', 'permissions'])
                ->get()
                ->filter(fn (Admin $admin): bool => $admin->canAccess(substr($rule, 11)))
                ->values(),
            str_starts_with($rule, 'admin:') => Admin::query()->whereKey((int) substr($rule, 6))->whereNull('disabled_at')->get(),
            default => throw new InvalidArgumentException("Unknown approval rule [{$rule}]."),
        };
    }

    /**
     * Until the Super Admin role exists (Phase 1, roles), a Super Admin is a
     * non-mother admin with full access.
     *
     * @return Collection<int, Admin>
     */
    private function superAdmins(): Collection
    {
        return $this->remembered('super_admin', fn (): Collection => Admin::query()->where('is_super_admin', false)->where('full_access', true)->whereNull('disabled_at')->get());
    }

    /**
     * @return Collection<int, Admin>
     */
    private function motherAdmin(): Collection
    {
        return $this->remembered('mother_admin', fn (): Collection => Admin::query()->where('is_super_admin', true)->whereNull('disabled_at')->get());
    }

    private function assertValidRule(string $rule): void
    {
        $valid = in_array($rule, ['super_admin', 'mother_admin'], true)
            || preg_match('/^permission:[a-z0-9-]+$/', $rule) === 1
            || preg_match('/^admin:\d+$/', $rule) === 1;

        if (! $valid) {
            throw new InvalidArgumentException("Unknown approval rule [{$rule}].");
        }
    }
}
