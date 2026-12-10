<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $staff_chat_room_id
 * @property int $employee_id
 * @property string $sender_name
 * @property string $body
 * @property string|null $attachment_path
 * @property string|null $attachment_name
 */
class StaffChatMessage extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];
}
