<?php

namespace App\Models;

use App\Support\Audit\AuditLogger;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * One append-only audit record. The table exists on both the `pgsql` and
 * `admin` connections; use {@see AuditLogger} to write and
 * `AuditLog::on($connection)` to read.
 *
 * Immutability is enforced at application level only (decision AUD-05 B):
 * a developer with direct database access can still change rows.
 *
 * @property string $id
 * @property Carbon $occurred_at
 * @property string|null $actor_type admin|user|null (null = system)
 * @property int|null $actor_id
 * @property string|null $actor_name Name snapshot at the time of the action
 * @property string $action
 * @property string $auditable_type
 * @property string $auditable_id
 * @property array<string, mixed>|null $old_values
 * @property array<string, mixed>|null $new_values
 * @property string|null $reason
 */
class AuditLog extends Model
{
    use HasUlids;

    public $timestamps = false;

    protected $guarded = [];

    protected static function booted(): void
    {
        static::updating(function (): never {
            throw new LogicException('Audit records are append-only and cannot be updated.');
        });

        static::deleting(function (): never {
            throw new LogicException('Audit records are append-only and cannot be deleted.');
        });
    }

    protected function casts(): array
    {
        return [
            'occurred_at' => 'datetime',
            'actor_id' => 'integer',
            'old_values' => 'array',
            'new_values' => 'array',
        ];
    }
}
