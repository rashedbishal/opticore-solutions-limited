<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * The delivery work for one confirmed order.
 *
 * @property string $id
 * @property string $reference
 * @property string $company_id
 * @property string $service_order_id
 * @property string $name
 * @property int $status_id
 * @property int|null $pm_employee_id
 * @property string|null $budget
 * @property Carbon|null $delivered_at
 * @property string|null $delivered_by_name
 * @property Carbon|null $due_on
 */
class Project extends Model
{
    use Auditable, BelongsToCompany, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['due_on' => 'date', 'delivered_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<ServiceOrder, $this>
     */
    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class)->withoutGlobalScopes();
    }

    /**
     * @return BelongsTo<ProjectStatus, $this>
     */
    public function status(): BelongsTo
    {
        return $this->belongsTo(ProjectStatus::class, 'status_id');
    }

    /**
     * @return HasMany<SubProject, $this>
     */
    public function subProjects(): HasMany
    {
        return $this->hasMany(SubProject::class)->orderBy('created_at');
    }
}
