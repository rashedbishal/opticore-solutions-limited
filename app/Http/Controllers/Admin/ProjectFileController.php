<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectFile;
use App\Rules\GenuineUpload;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * A project's internal files. Gated by the `projects` permission key; clients
 * only ever see released deliverables, never these.
 */
class ProjectFileController extends Controller
{
    public function index(Project $project): Response
    {
        return Inertia::render('Admin/Project/Files', [
            'project' => ['id' => $project->id, 'name' => "{$project->reference} {$project->name}"],
            'folders' => ProjectFile::FOLDERS,
            'files' => ProjectFile::query()->where('project_id', $project->id)->orderByDesc('id')->get()->map(fn (ProjectFile $f): array => [
                'id' => $f->id,
                'folder' => $f->folder,
                'name' => $f->original_name,
                'by' => $f->getAttribute('uploaded_by_name'),
                'on' => $f->created_at->toDateString(),
            ])->all(),
        ]);
    }

    public function store(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['folder' => ['required', Rule::in(array_keys(ProjectFile::FOLDERS))], 'file' => ['required', 'file', 'extensions:'.implode(',', config('uploads.project_file.extensions')), new GenuineUpload, 'max:'.config('uploads.project_file.max_kb')]]);
        $file = $request->file('file');

        ProjectFile::create([
            'project_id' => $project->id,
            'folder' => $validated['folder'],
            'file_path' => $file->store("project-files/{$project->id}", 'local'),
            'original_name' => $file->getClientOriginalName(),
            'size' => $file->getSize(),
            'uploaded_by_name' => $request->user('admin')->name,
        ]);

        return back()->with('success', 'Uploaded.');
    }

    public function download(ProjectFile $file): StreamedResponse
    {
        abort_unless(Storage::disk('local')->exists($file->file_path), 404);

        return Storage::disk('local')->download($file->file_path, $file->original_name);
    }

    public function destroy(ProjectFile $file): RedirectResponse
    {
        Storage::disk('local')->delete($file->file_path);
        $file->delete();

        return back();
    }
}
