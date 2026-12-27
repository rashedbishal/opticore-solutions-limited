<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\JobApplication;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class JobApplicationController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100'], 'status' => ['nullable', Rule::in(array_keys(config('careers.statuses')))]]);
        $q = trim((string) ($filters['q'] ?? ''));
        $like = '%'.addcslashes($q, '%_\\').'%';

        return Inertia::render('Admin/JobApplication/Index', [
            // Only what the screen shows (the stored file path stays on the server).
            'jobApplications' => JobApplication::query()
                ->select(['id', 'name', 'email', 'phone', 'role', 'status', 'notes', 'portfolio_url', 'resume_original_name', 'created_at'])
                ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w->where('name', 'ilike', $like)->orWhere('email', 'ilike', $like)->orWhere('role', 'ilike', $like)->orWhere('phone', 'ilike', $like)))
                ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
                ->latest()->paginate(10)->withQueryString(),
            'filters' => ['q' => $q, 'status' => $filters['status'] ?? ''],
            'statuses' => config('careers.statuses'),
            'retentionMonths' => (int) config('careers.retention_months'),
        ]);
    }

    /**
     * Mark an application new, shortlisted or rejected, and keep private notes on it.
     */
    public function update(Request $request, JobApplication $jobApplication): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'required', Rule::in(array_keys(config('careers.statuses')))],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);

        $jobApplication->update($validated);

        return back()->with('success', 'Saved.');
    }

    public function downloadResume(JobApplication $jobApplication): StreamedResponse
    {
        abort_unless(Storage::disk('local')->exists($jobApplication->resume_path), 404);

        return Storage::disk('local')->download(
            $jobApplication->resume_path,
            $jobApplication->resume_original_name,
        );
    }

    public function destroy(JobApplication $jobApplication): RedirectResponse
    {
        Storage::disk('local')->delete($jobApplication->resume_path);

        $jobApplication->delete();

        return back()->with('success', 'Job application deleted.');
    }
}
