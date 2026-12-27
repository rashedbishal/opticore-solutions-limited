<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectMessage;
use App\Rules\GenuineUpload;
use App\Support\Ai\AiProvider;
use App\Support\Ai\AiSwitch;
use App\Support\EmergencyControls;
use App\Support\Projects\ProjectRoom;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Project rooms from the three sides: client, employee portal and admin panel.
 */
class ProjectRoomController extends Controller
{
    public function __construct(private readonly ProjectRoom $room) {}

    /* ---- client (the Project query is limited to their company) ---- */

    public function clientPost(Request $request, Project $project): RedirectResponse
    {
        abort_unless($this->room->isClientMember($project->id, $request->user()->id), 404);
        $this->store($request, $project, $request->user()->name, true);

        return back();
    }

    public function clientFile(Request $request, ProjectMessage $message): StreamedResponse
    {
        abort_unless(! $message->internal && Project::query()->whereKey($message->project_id)->exists() && $this->room->isClientMember($message->project_id, $request->user()->id), 404);

        return $this->download($message);
    }

    /* ---- employee portal: members only ---- */

    public function staffIndex(Request $request, ?string $project = null): Response
    {
        $employee = $this->employee($request);
        $mine = DB::table('project_room_members')->where('employee_id', $employee->id)->pluck('project_id');
        abort_if($project !== null && ! $mine->contains($project), 404);

        if ($project !== null) {
            $this->room->markRead($project, $employee->id, null);
        }

        return Inertia::render('Staff/Rooms', [
            'rooms' => Project::withoutGlobalScopes()->whereIn('id', $mine)->orderByDesc('reference')->get()->map(fn (Project $p): array => ['id' => $p->id, 'name' => "{$p->reference} {$p->name}"])->all(),
            'selected' => $project,
            'messages' => $project === null ? [] : $this->room->messages($project, false, $request->query('room_q')),
            'sub_projects' => $project === null ? [] : DB::table('sub_projects')->where('project_id', $project)->get(['id', 'name']),
        ]);
    }

    public function staffPost(Request $request, string $project): RedirectResponse
    {
        $employee = $this->employee($request);
        abort_unless($this->room->isStaffMember($project, $employee->id), 404);
        $this->store($request, Project::withoutGlobalScopes()->findOrFail($project), $employee->full_name, false);

        return back();
    }

    public function staffFile(Request $request, ProjectMessage $message): StreamedResponse
    {
        abort_unless($this->room->isStaffMember($message->project_id, $this->employee($request)->id), 404);

        return $this->download($message);
    }

    /* ---- admin panel: `projects` permission ---- */

    public function adminPost(Request $request, Project $project): RedirectResponse
    {
        $this->store($request, $project, $request->user('admin')->name, false);

        return back();
    }

    public function adminFile(ProjectMessage $message): StreamedResponse
    {
        return $this->download($message);
    }

    public function addMember(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['employee_id' => ['required_without:user_id', 'integer'], 'user_id' => ['required_without:employee_id', 'integer']]);

        isset($validated['user_id'])
            ? $this->room->addClient($project, (int) $validated['user_id'])
            : $this->room->addEmployee($project, (int) $validated['employee_id']);

        return back()->with('success', 'Added to the room.');
    }

    public function removeMember(Project $project, int $member): RedirectResponse
    {
        $this->room->remove($project, $member);

        return back();
    }

    private function store(Request $request, Project $project, string $name, bool $fromClient): void
    {
        $validated = $request->validate([
            'body' => ['required_without:file', 'nullable', 'string', 'max:5000'],
            'file' => ['nullable', 'file', 'extensions:'.implode(',', config('uploads.chat.extensions')), new GenuineUpload, 'max:'.config('uploads.chat.max_kb')],
            'internal' => ['boolean'],
            'sub_project_id' => ['nullable', 'string'],
        ]);

        $this->room->post($project, $name, (string) ($validated['body'] ?? ''), $fromClient, (bool) ($validated['internal'] ?? false), $validated['sub_project_id'] ?? null, $request->file('file'));
    }

    private function download(ProjectMessage $message): StreamedResponse
    {
        abort_unless($message->attachment_path !== null && Storage::disk('local')->exists($message->attachment_path), 404);

        return Storage::disk('local')->download($message->attachment_path, $message->attachment_name);
    }

    private function employee(Request $request): Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
    }

    /**
     * An English version of one message, for staff. Only that message's text is sent out.
     */
    public function translate(Request $request, ProjectMessage $message): JsonResponse
    {
        abort_unless(AiSwitch::translationOn() && ! EmergencyControls::on(EmergencyControls::CLIENT_CHAT_OFF), 404);

        $text = app(AiProvider::class)->reply('Translate the user\'s message into English. If it is already English, translate it into Bangla. Reply with the translation only.', [['from' => 'client', 'text' => mb_substr($message->body, 0, 2000)]]);

        return response()->json(['text' => $text ?? 'The translation service is not available.']);
    }
}
