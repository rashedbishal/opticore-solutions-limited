<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;

/**
 * A request to raise a project's budget.
 *
 * @property string $id
 * @property string $project_id
 * @property string $extra
 * @property string $reason
 * @property string $status pending|approved|rejected
 * @property string|null $approval_request_id
 */
class ProjectBudgetRequest extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];
}
