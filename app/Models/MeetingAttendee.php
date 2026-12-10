<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Either a staff member (employee_id) or a client (user_id).
 *
 * @property int $id
 * @property string $meeting_id
 * @property int|null $employee_id
 * @property int|null $user_id
 * @property string $response pending|yes|no
 */
class MeetingAttendee extends Model
{
    protected $guarded = [];
}
