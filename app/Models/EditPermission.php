<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $requester_admin_id
 * @property int $previous_admin_id
 * @property string $route
 * @property string $record
 * @property string $summary
 * @property string|null $url
 * @property string $status pending|approved|refused|used
 */
class EditPermission extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
