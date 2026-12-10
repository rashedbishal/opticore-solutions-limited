<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $project_id
 * @property string|null $sub_project_id
 * @property bool $from_client
 * @property string $sender_name
 * @property string $body
 * @property bool $internal
 * @property string|null $attachment_path
 * @property string|null $attachment_name
 */
class ProjectMessage extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['from_client' => 'boolean', 'internal' => 'boolean'];
    }
}
