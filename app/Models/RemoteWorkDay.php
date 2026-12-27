<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * A day an employee is allowed to sign in from outside the office.
 *
 * @property int $employee_id
 * @property string $work_date
 */
class RemoteWorkDay extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
