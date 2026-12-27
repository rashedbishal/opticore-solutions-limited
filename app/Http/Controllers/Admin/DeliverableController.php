<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Deliverable;
use App\Models\DeliverableVersion;
use App\Models\Project;
use App\Rules\GenuineUpload;
use App\Support\Projects\Deliverables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Deliverable files for a project. Gated by the `projects` permission key.
 */
class DeliverableController extends Controller
{
    public function __construct(private readonly Deliverables $deliverables) {}

    public function store(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['name' => ['required', 'string', 'max:255'], 'sub_project_id' => ['nullable', 'string']]);

        $this->deliverables->create($project, $validated['name'], $validated['sub_project_id'] ?? null);

        return back()->with('success', 'Deliverable added. Upload the first version when it is ready.');
    }

    public function upload(Request $request, Deliverable $deliverable): RedirectResponse
    {
        $request->validate(['file' => ['required', 'file', 'extensions:'.implode(',', config('uploads.deliverable.extensions')), new GenuineUpload, 'max:'.config('uploads.deliverable.max_kb')]]);

        $this->deliverables->upload($deliverable, $request->file('file'), $request->user('admin'));

        return back()->with('success', 'Uploaded. The Team Leader must review it before the client sees it.');
    }

    public function uploadLink(Request $request, Deliverable $deliverable): RedirectResponse
    {
        $validated = $request->validate(['url' => ['required', 'url:https', 'max:1000'], 'name' => ['required', 'string', 'max:150']]);

        $this->deliverables->uploadLink($deliverable, $validated['url'], $validated['name'], $request->user('admin'));

        return back()->with('success', 'Link added. The Team Leader must review it before the client sees it.');
    }

    public function review(Request $request, DeliverableVersion $version): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'note' => ['nullable', 'string', 'max:255']]);

        $this->deliverables->review($version, (bool) $validated['approve'], $validated['note'] ?? null, $request->user('admin'));

        return back()->with('success', $validated['approve'] ? 'Approved and released to the client.' : 'Rejected. Upload a new version.');
    }

    public function cause(Request $request, DeliverableVersion $version): RedirectResponse
    {
        $validated = $request->validate(['cause' => ['required', 'in:our_error,client_change']]);

        $this->deliverables->recordCause($version, $validated['cause'], $request->user('admin'));

        return back()->with('success', 'Noted.');
    }

    /**
     * Whether revisions beyond the included number are charged (QUO-26).
     */
    public function revisions(Request $request, Deliverable $deliverable): RedirectResponse
    {
        $deliverable->forceFill($request->validate([
            'included_revisions' => ['required', 'integer', 'between:0,50'],
            'extra_revisions' => ['nullable', 'in:free,paid'],
        ]))->save();

        return back()->with('success', 'Saved.');
    }

    /**
     * A link anyone can open without signing in, which stops working after 30
     * minutes (SEC-13). For sharing a file with someone outside the system.
     */
    public function share(DeliverableVersion $version): RedirectResponse
    {
        abort_if($version->getAttribute('external_url') !== null, 422);

        return back()->with('success', 'Link (works for 30 minutes): '.URL::temporarySignedRoute('shared.deliverable', now()->addMinutes(30), ['version' => $version->id]));
    }

    /**
     * Opened from a shared link: no sign-in, but the signature must be valid and unexpired.
     */
    public function shared(DeliverableVersion $version): StreamedResponse
    {
        abort_unless($version->file_path !== null && Storage::disk('local')->exists($version->file_path), 404);

        return Storage::disk('local')->download($version->file_path, $version->original_name);
    }

    public function download(DeliverableVersion $version): StreamedResponse|RedirectResponse
    {
        if ($version->getAttribute('external_url') !== null) {
            return redirect()->away($version->getAttribute('external_url'));
        }

        abort_unless(Storage::disk('local')->exists($version->file_path), 404);

        return Storage::disk('local')->download($version->file_path, $version->original_name);
    }
}
