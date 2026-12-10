<?php

namespace App\Models\Concerns;

use App\Models\Project;
use Illuminate\Validation\ValidationException;

/**
 * Once a project is financially closed, no new work or cost is added to it.
 */
trait ClosedProjectsTakeNothingNew
{
    public static function bootClosedProjectsTakeNothingNew(): void
    {
        static::creating(function (self $model): void {
            $project = $model->closureProjectId();

            if ($project !== null && Project::withoutGlobalScopes()->whereKey($project)->whereNotNull('closed_at')->exists()) {
                throw ValidationException::withMessages(['project' => 'This project is closed. A Super Admin can reopen it.']);
            }
        });
    }

    public function closureProjectId(): ?string
    {
        return $this->getAttribute('project_id');
    }
}
