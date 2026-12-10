<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $title
 * @property string $body
 */
class DocumentTemplate extends Model
{
    use Auditable;

    /** What can be written in a template, as {{name}} and so on. */
    public const PLACEHOLDERS = ['name', 'employee_id', 'designation', 'department', 'employment_type', 'joined_on', 'today', 'salary'];

    protected $connection = 'admin';

    protected $guarded = [];
}
