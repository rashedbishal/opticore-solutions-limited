<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $employee_id
 * @property string $title
 * @property string $file_path
 * @property string $original_name
 */
class EmployeeDocument extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
