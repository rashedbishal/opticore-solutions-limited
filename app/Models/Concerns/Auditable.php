<?php

namespace App\Models\Concerns;

use App\Models\AuditLog;
use App\Support\Audit\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Records created / updated / deleted (and restored) events for a model in the
 * audit trail of the model's own database. Add to AgencyOS business models.
 *
 * Optional property `$auditExclude` (array of attribute names) lists extra
 * attributes whose values are recorded as redacted. Hidden attributes and the
 * secrets in {@see AuditLogger::ALWAYS_REDACTED} are always redacted.
 */
trait Auditable
{
    public static function bootAuditable(): void
    {
        static::created(function ($model) {
            $model->auditSafely(fn () => $model->writeAudit('created', [], $model->getAttributes()));
        });

        static::updated(function ($model) {
            $changes = $model->getChanges();
            unset($changes[$model->getUpdatedAtColumn()]);

            // Housekeeping columns that change on every sign-in are not worth a record.
            foreach (property_exists($model, 'auditIgnore') ? $model->auditIgnore : [] as $ignored) {
                unset($changes[$ignored]);
            }

            if ($changes === []) {
                return;
            }

            $old = array_intersect_key($model->getOriginal(), $changes);
            $model->auditSafely(fn () => $model->writeAudit('updated', $old, $changes));
        });

        static::deleted(function ($model) {
            $forced = method_exists($model, 'isForceDeleting') && $model->isForceDeleting();
            $action = $forced ? 'force_deleted' : 'deleted';
            $model->auditSafely(fn () => $model->writeAudit($action, $model->getAttributes(), []));
        });

        if (in_array(SoftDeletes::class, class_uses_recursive(static::class), true)) {
            static::registerModelEvent('restored', function ($model) {
                $model->auditSafely(fn () => $model->writeAudit('restored'));
            });
        }
    }

    /**
     * This record's audit trail, newest first, read from the model's own database.
     *
     * @return Builder<AuditLog>
     */
    public function auditLogs(): Builder
    {
        return AuditLog::on($this->getConnectionName())
            ->where('auditable_type', $this->getMorphClass())
            ->where('auditable_id', (string) $this->getKey())
            ->latest('occurred_at');
    }

    /**
     * Write an audit record with an optional reason typed by the person.
     *
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    /**
     * A model that sits in a payment or sign-in path sets `$auditSoftFail = true`,
     * so a problem writing its history is reported but never stops the real work.
     */
    public function auditSafely(\Closure $write): void
    {
        if (! (property_exists($this, 'auditSoftFail') && $this->auditSoftFail)) {
            $write();

            return;
        }

        try {
            $write();
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public function writeAudit(string $action, array $old = [], array $new = [], ?string $reason = null): AuditLog
    {
        $logger = app(AuditLogger::class);
        $redact = array_merge(
            AuditLogger::ALWAYS_REDACTED,
            $this->getHidden(),
            property_exists($this, 'auditExclude') ? $this->auditExclude : [],
        );

        return $logger->record(
            $this,
            $action,
            $logger->redact($old, $redact),
            $logger->redact($new, $redact),
            $reason,
        );
    }
}
