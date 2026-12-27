<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Database\Factories\CompanyFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * A client company: the tenant that owns client-facing data.
 *
 * @property string $id
 * @property string $name
 * @property string $type company|individual
 * @property string $status active|suspended
 * @property Carbon|null $suspended_at
 */
class Company extends Model
{
    /** @use HasFactory<CompanyFactory> */
    use Auditable, HasFactory, HasUlids, SoftDeletes;

    public const TYPE_COMPANY = 'company';

    public const TYPE_INDIVIDUAL = 'individual';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_SUSPENDED = 'suspended';

    protected $fillable = [
        'name', 'type', 'industry', 'phone', 'address', 'billing_name', 'billing_email', 'bin', 'established_year', 'description', 'trade_licence_path',
    ];

    protected function casts(): array
    {
        return ['suspended_at' => 'datetime', 'established_year' => 'integer'];
    }

    /**
     * One client login per company (Tier 1 CLI-16).
     *
     * @return HasOne<User, $this>
     */
    public function owner(): HasOne
    {
        return $this->hasOne(User::class);
    }

    public function isSuspended(): bool
    {
        return $this->status === self::STATUS_SUSPENDED;
    }

    /** Staff action: block the company, keeping its data (Tier 2 CLI-21). */
    public function suspend(string $reason): void
    {
        $this->forceFill([
            'status' => self::STATUS_SUSPENDED,
            'suspended_at' => now(),
            'suspension_reason' => $reason,
        ])->save();
    }

    public function reinstate(): void
    {
        $this->forceFill([
            'status' => self::STATUS_ACTIVE,
            'suspended_at' => null,
            'suspension_reason' => null,
        ])->save();
    }
}
