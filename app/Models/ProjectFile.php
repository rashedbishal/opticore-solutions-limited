<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $project_id
 * @property string $folder
 * @property string $file_path
 * @property string $original_name
 */
class ProjectFile extends Model
{
    use Auditable;

    /** The same folders on every project. */
    public const FOLDERS = ['brief' => 'Brief', 'working' => 'Working files', 'final' => 'Final files', 'other' => 'Other'];

    protected $guarded = [];
}
