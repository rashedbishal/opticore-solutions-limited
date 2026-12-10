<?php

namespace App\Support\Audit;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Single place that writes audit records. The record goes to the same database
 * as the audited model (decision AUD-01 A) so it joins that model's
 * transaction and sensitive staff data stays in the `admin` database.
 */
class AuditLogger
{
    /** Attributes whose values are never copied into the audit trail. */
    public const ALWAYS_REDACTED = ['password', 'remember_token', 'two_factor_secret', 'two_factor_recovery_codes', 'two_factor_recovery', 'screen_pin', 'payslip_password'];

    public const REDACTED = '[redacted]';

    /**
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    public function record(Model $subject, string $action, array $old = [], array $new = [], ?string $reason = null): AuditLog
    {
        [$actorType, $actor] = $this->resolveActor();

        $log = new AuditLog;
        $log->setConnection($subject->getConnectionName());
        $log->forceFill([
            'occurred_at' => now(),
            'actor_type' => $actorType,
            'actor_id' => $actor?->getAuthIdentifier(),
            'actor_name' => $actor?->name,
            'action' => $action,
            'auditable_type' => $subject->getMorphClass(),
            'auditable_id' => (string) $subject->getKey(),
            'old_values' => $old === [] ? null : $old,
            'new_values' => $new === [] ? null : $new,
            'reason' => $reason,
            'ip_address' => request()->ip(),
            'user_agent' => $this->userAgent(),
        ])->save();

        return $log;
    }

    /**
     * Log that someone only looked at a sensitive record (decision AUD-04 A).
     */
    public function viewed(Model $subject, ?string $reason = null): AuditLog
    {
        return $this->record($subject, 'viewed', reason: $reason);
    }

    /**
     * Drop attributes that must not appear in the trail.
     *
     * @param  array<string, mixed>  $attributes
     * @param  array<int, string>  $redact
     * @return array<string, mixed>
     */
    public function redact(array $attributes, array $redact): array
    {
        foreach ($redact as $key) {
            if (array_key_exists($key, $attributes)) {
                $attributes[$key] = self::REDACTED;
            }
        }

        return $attributes;
    }

    /**
     * @return array{0: string|null, 1: Admin|User|null}
     */
    private function resolveActor(): array
    {
        $admin = auth('admin')->user();
        if ($admin instanceof Admin) {
            return ['admin', $admin];
        }

        $user = auth('web')->user();
        if ($user instanceof User) {
            return ['user', $user];
        }

        return [null, null];
    }

    private function userAgent(): ?string
    {
        $agent = request()->userAgent();

        return $agent === null ? null : mb_substr($agent, 0, 255);
    }
}
