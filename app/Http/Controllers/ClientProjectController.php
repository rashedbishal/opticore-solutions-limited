<?php

namespace App\Http\Controllers;

use App\Models\Deliverable;
use App\Models\DeliverableVersion;
use App\Models\Project;
use App\Models\ProjectMilestone;
use App\Support\Projects\Deliverables;
use App\Support\Projects\ProjectRoom;
use App\Support\Projects\Projects;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * A client's projects. BelongsToCompany limits them to the client's company.
 * Clients see only versions the Team Leader released, never staff names (PRJ-22
 * is about staff; clients just see the status and the files).
 */
class ClientProjectController extends Controller
{
    public function __construct(private readonly Projects $projects, private readonly Deliverables $deliverables) {}

    public function index(): Response
    {
        return Inertia::render('Projects/Index', [
            'projects' => Project::query()->with('status')->latest()->get()->map(fn (Project $p): array => [
                'id' => $p->id,
                'reference' => $p->reference,
                'name' => $p->name,
                'status' => data_get($p, 'status.name') ?? '—',
                'progress' => $this->projects->progress($p),
                'due_on' => $p->due_on?->toDateString(),
                'next' => $this->whoActsNext($p),
            ]),
        ]);
    }

    /**
     * One plain line on whose turn it is (UX-12).
     */
    private function whoActsNext(Project $project): string
    {
        $toReview = Deliverable::where('project_id', $project->id)->with('versions')->get()->filter(fn (Deliverable $d): bool => $d->state() === 'awaiting_client')->count();

        return match (true) {
            $project->delivered_at !== null => 'Delivered',
            $toReview > 0 => "Your turn: {$toReview} file(s) to look at",
            $project->getAttribute('waiting_on_client_since') !== null => 'Your turn: '.($project->getAttribute('waiting_for') ?: 'we need something from you'),
            default => 'Our turn: the team is working on it',
        };
    }

    public function show(Request $request, Project $project): Response
    {
        $room = app(ProjectRoom::class);
        $inRoom = $room->isClientMember($project->id, $request->user()->id);
        $project->load('status');
        $deliverables = Deliverable::where('project_id', $project->id)->with('versions')->orderBy('created_at')->get();

        if ($inRoom) {
            $room->markRead($project->id, null, $request->user()->id);
        }

        return Inertia::render('Projects/Show', [
            'project' => [
                'id' => $project->id,
                'reference' => $project->reference,
                'name' => $project->name,
                'status' => data_get($project, 'status.name') ?? '—',
                'progress' => $this->projects->progress($project),
                'due_on' => $project->due_on?->toDateString(),
                'delivered_on' => $project->delivered_at?->toDateString(),
                'review' => DB::table('project_reviews')->where('project_id', $project->id)->first(['rating', 'comment']),
            ],
            // Only milestones marked for the client, with no owner, notes or date history.
            'milestones' => ProjectMilestone::query()->where('project_id', $project->id)->where('client_facing', true)->orderBy('sort_order')->orderBy('created_at')->get()->map(fn (ProjectMilestone $m): array => [
                'id' => $m->id,
                'name' => $m->name,
                'due_on' => $m->due_on?->toDateString(),
                'done' => $m->status === 'done',
            ])->all(),
            'room' => $inRoom ? $room->messages($project->id, true, $request->query('room_q')) : null,
            'deliverables' => $deliverables->map(fn (Deliverable $d): array => [
                'id' => $d->id,
                'name' => $d->name,
                'revisions' => $this->deliverables->revisions($d),
                'versions' => $d->versions->filter(fn (DeliverableVersion $v) => $v->released_at !== null)->map(fn (DeliverableVersion $v): array => [
                    'id' => $v->id,
                    'version' => $v->version,
                    'file' => $v->original_name,
                    'released_at' => $v->released_at?->toDateString(),
                    'decision' => $v->client_decision,
                    'note' => $v->client_note,
                    'can_decide' => $v->client_decision === null && $v->id === $d->versions->first()?->id,
                ])->values()->all(),
            ])->filter(fn (array $d): bool => $d['versions'] !== [])->values()->all(),
        ]);
    }

    public function review(Request $request, Project $project): RedirectResponse
    {
        // Anyone from the company that owns the project may review it, as they may see it and answer its files.
        abort_unless($project->delivered_at !== null && $request->user()->company_id !== null && (string) $request->user()->company_id === (string) $project->company_id, 403);
        $validated = $request->validate(['rating' => ['required', 'integer', 'between:1,5'], 'comment' => ['nullable', 'string', 'max:2000']]);

        // Once: a second answer is refused, not silently thanked.
        if (DB::table('project_reviews')->where('project_id', $project->id)->exists()) {
            return back()->withErrors(['rating' => 'This project has already been reviewed.']);
        }

        DB::table('project_reviews')->insertOrIgnore(['project_id' => $project->id, 'user_id' => $request->user()->id, 'rating' => $validated['rating'], 'comment' => $validated['comment'] ?? null, 'created_at' => now(), 'updated_at' => now()]);

        return back()->with('success', 'Thank you for your review.');
    }

    public function decide(Request $request, DeliverableVersion $version): RedirectResponse
    {
        $this->authorizeVersion($version);
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'note' => ['nullable', 'string', 'max:2000']]);

        $this->deliverables->clientDecide($version, (bool) $validated['approve'], $validated['note'] ?? null, $request->user());

        return back()->with('success', $validated['approve'] ? 'Thank you, approved.' : 'We have your notes and will send a new version.');
    }

    public function download(DeliverableVersion $version): StreamedResponse|RedirectResponse
    {
        $this->authorizeVersion($version);

        if ($version->getAttribute('external_url') !== null) {
            return redirect()->away($version->getAttribute('external_url'));
        }

        return Storage::disk('local')->download($version->file_path, $version->original_name);
    }

    /**
     * Released versions of the client's own company only; anything else is a 404.
     */
    private function authorizeVersion(DeliverableVersion $version): void
    {
        abort_unless(
            $version->released_at !== null && Project::query()->whereKey($version->deliverable->project_id)->exists(),
            404,
        );
    }
}
