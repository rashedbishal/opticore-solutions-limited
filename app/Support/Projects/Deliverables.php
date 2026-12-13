<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\Deliverable;
use App\Models\DeliverableVersion;
use App\Models\Project;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Deliverables: staff upload versions, the Team Leader reviews each one before
 * the client sees it (PRJ-17), the client approves or asks for changes per
 * file (PRJ-10). Each "request changes" is one revision (QUO-26).
 */
class Deliverables
{
    public function __construct(private readonly Projects $projects, private readonly OrderNotifications $notifications) {}

    public function create(Project $project, string $name, ?string $subProjectId): Deliverable
    {
        if ($subProjectId !== null && ! $project->subProjects()->whereKey($subProjectId)->exists()) {
            throw ValidationException::withMessages(['sub_project_id' => 'Choose a sub-project of this project.']);
        }

        // The quotation the client approved says how many revisions are included.
        $included = DB::table('quotation_versions')->where('id', ServiceOrder::withoutGlobalScopes()->whereKey($project->service_order_id)->value('quotation_version_id'))->value('revisions_included');

        return Deliverable::create(['project_id' => $project->id, 'sub_project_id' => $subProjectId, 'name' => $name] + ($included === null ? [] : ['included_revisions' => (int) $included]));
    }

    public function upload(Deliverable $deliverable, UploadedFile $file, Admin $by): DeliverableVersion
    {
        return DB::transaction(function () use ($deliverable, $file, $by): DeliverableVersion {
            Deliverable::whereKey($deliverable->id)->lockForUpdate()->firstOrFail();
            $deliverable->load('versions');

            if (! in_array($deliverable->state(), ['needs_upload', 'changes_requested'], true)) {
                throw ValidationException::withMessages(['file' => 'The latest version is still being reviewed or is with the client. Upload again only after it is rejected or the client asks for changes.']);
            }

            $number = (int) $deliverable->versions()->max('version') + 1;

            return $deliverable->versions()->create([
                'version' => $number,
                'file_path' => $file->store("deliverables/{$deliverable->project_id}", 'local'),
                'original_name' => $file->getClientOriginalName(),
                'size' => $file->getSize(),
                'uploaded_by_admin_id' => $by->getKey(),
                'uploaded_by_name' => $by->name,
                'review' => 'pending',
            ]);
        });
    }

    /**
     * A version that is a link to a file kept elsewhere (ARC-08).
     */
    public function uploadLink(Deliverable $deliverable, string $url, string $name, Admin $by): DeliverableVersion
    {
        return DB::transaction(function () use ($deliverable, $url, $name, $by): DeliverableVersion {
            Deliverable::whereKey($deliverable->id)->lockForUpdate()->firstOrFail();
            $deliverable->load('versions');

            if (! in_array($deliverable->state(), ['needs_upload', 'changes_requested'], true)) {
                throw ValidationException::withMessages(['url' => 'The latest version is still being reviewed or is with the client.']);
            }

            return $deliverable->versions()->create([
                'version' => (int) $deliverable->versions()->max('version') + 1,
                'file_path' => null,
                'external_url' => $url,
                'original_name' => $name,
                'size' => 0,
                'uploaded_by_admin_id' => $by->getKey(),
                'uploaded_by_name' => $by->name,
                'review' => 'pending',
            ]);
        });
    }

    /**
     * The department's Team Leader (or a Super Admin) checks the version before the client sees it.
     */
    public function review(DeliverableVersion $version, bool $approve, ?string $note, Admin $by): DeliverableVersion
    {
        $this->ensureMayReview($version, $by);

        if ($version->review !== 'pending') {
            throw ValidationException::withMessages(['review' => 'This version was already reviewed.']);
        }

        $version->update([
            'review' => $approve ? 'approved' : 'rejected',
            'reviewed_by_name' => $by->name,
            'reviewed_at' => now(),
            'review_note' => $note,
            'released_at' => $approve ? now() : null,
        ]);

        if ($approve) {
            $this->notifications->deliverableReleased($version);
        }

        return $version;
    }

    /**
     * Whether a revision was our mistake or the client changing their mind.
     * Decided by whoever may review the file; the client does not see it.
     */
    public function recordCause(DeliverableVersion $version, string $cause, Admin $by): void
    {
        $this->ensureMayReview($version, $by);

        if ($version->client_decision !== 'changes_requested') {
            throw ValidationException::withMessages(['cause' => 'Only a request for changes has a cause.']);
        }

        $version->forceFill(['revision_cause' => $cause])->save();
    }

    public function mayReview(DeliverableVersion $version, Admin $by): bool
    {
        $sub = $version->deliverable->subProject;

        return $sub !== null ? $this->projects->mayDecide($sub, $by) : ($by->is_super_admin || $by->full_access);
    }

    private function ensureMayReview(DeliverableVersion $version, Admin $by): void
    {
        if (! $this->mayReview($version, $by)) {
            throw ValidationException::withMessages(['review' => "Only the Team Leader of this file's department can review it."]);
        }
    }

    public function clientDecide(DeliverableVersion $version, bool $approve, ?string $note, User $client): DeliverableVersion
    {
        $latest = $version->deliverable->versions()->first();

        if ($version->released_at === null || $latest?->id !== $version->id || $version->client_decision !== null) {
            throw ValidationException::withMessages(['decision' => 'This version cannot be decided any more.']);
        }

        if (! $approve && trim((string) $note) === '') {
            throw ValidationException::withMessages(['note' => 'Tell us what to change.']);
        }

        $version->update([
            'client_decision' => $approve ? 'approved' : 'changes_requested',
            'client_note' => $note,
            'client_decided_at' => now(),
            'client_decided_by_user_id' => $client->id,
        ]);

        $this->notifications->deliverableDecided($version);

        return $version;
    }

    public function revisions(Deliverable $deliverable): int
    {
        return $deliverable->versions()->where('client_decision', 'changes_requested')->count();
    }
}
