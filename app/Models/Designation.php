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
 * @property int|null $department_id The department this title belongs to; null means every department.
 */
class Designation extends Model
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
