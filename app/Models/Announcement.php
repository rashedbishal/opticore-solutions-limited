<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $title
 * @property string $body
 * @property string $audience all|department|departments|people|team_leaders|clients|client_list
 * @property array<int, int>|null $target_ids
 * @property int|null $department_id
 * @property bool $track_reads
 * @property string $sender_name
 * @property int $recipient_count
 */
class Announcement extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['track_reads' => 'boolean', 'target_ids' => 'array'];
    }
}
