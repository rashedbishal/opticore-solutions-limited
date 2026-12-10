<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Lives in the admin database with the staff it describes.
 *
 * @property int $id
 * @property string $name
 * @property int $notice_period_days
 */
class EmploymentType extends Model
{
    use Auditable, SoftDeletes;

    protected $connection = 'admin';

    protected $guarded = [];

    /**
     * @return HasMany<Employee, $this>
     */
    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }
}
