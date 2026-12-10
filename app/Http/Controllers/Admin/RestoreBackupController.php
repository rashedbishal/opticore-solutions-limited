<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\Backup\RestoreBackup;
use App\Support\NightlyBackup;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * Restoring a backup from the screen. Mother admin only.
 */
class RestoreBackupController extends Controller
{
    public function index(Request $request): Response
    {
        $this->motherOnly($request);

        return Inertia::render('Admin/Configuration/Restore', [
            'backups' => collect(File::glob($this->folder().'/*.zip'))->sortDesc()->values()->map(fn (string $path): array => [
                'name' => basename($path),
                'megabytes' => round(filesize($path) / 1048576, 1),
            ])->all(),
        ]);
    }

    public function store(Request $request, RestoreBackup $backup): RedirectResponse
    {
        $this->motherOnly($request);
        $validated = $request->validate([
            'confirm' => ['required', 'in:RESTORE'],
            'name' => ['nullable', 'required_without:upload', 'string', 'regex:/^[A-Za-z0-9_\-]+\.zip$/'],
            'upload' => ['nullable', 'file', 'mimes:zip'],
        ]);

        $path = $request->file('upload')?->getRealPath() ?: $this->folder().'/'.($validated['name'] ?? '');

        if (! is_file($path)) {
            return back()->withErrors(['name' => 'That backup is no longer here.']);
        }

        set_time_limit(1800);

        try {
            $result = $backup->restore($path);
        } catch (RuntimeException $e) {
            return back()->withErrors(['name' => $e->getMessage()]);
        }

        Log::warning('A backup was restored.', ['by' => $request->user('admin')->email, 'file' => basename($path)]);

        return back()->with('success', $result);
    }

    private function folder(): string
    {
        return storage_path('app/private/'.NightlyBackup::FOLDER);
    }

    private function motherOnly(Request $request): void
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin(), 403);
    }
}
