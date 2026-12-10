<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\ClosedProjectsTakeNothingNew;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A file the client is owed. Every upload is a numbered version.
 *
 * @property string $id
 * @property string $project_id
 * @property string|null $sub_project_id
 * @property string $name
 */
class Deliverable extends Model
{
    use Auditable, ClosedProjectsTakeNothingNew, HasUlids;

    protected $guarded = [];

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withoutGlobalScopes();
    }

    /**
     * @return BelongsTo<SubProject, $this>
     */
    public function subProject(): BelongsTo
    {
        return $this->belongsTo(SubProject::class);
    }

    /**
     * @return HasMany<DeliverableVersion, $this>
     */
    public function versions(): HasMany
    {
        return $this->hasMany(DeliverableVersion::class)->orderByDesc('version');
    }

    /**
     * Where the file stands, judged by its newest version: needs_upload,
     * in_review, awaiting_client, approved or changes_requested.
     */
    public function state(): string
    {
        $latest = $this->versions->first();

        return match (true) {
            $latest === null, $latest->review === 'rejected' => 'needs_upload',
            $latest->review === 'pending' => 'in_review',
            $latest->client_decision === 'approved' => 'approved',
            $latest->client_decision === 'changes_requested' => 'changes_requested',
            default => 'awaiting_client',
        };
    }
}
