<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\RunBackupRestore;
use App\Models\Admin;
use App\Support\Backup\BackupLock;
use App\Support\Backup\RestoreBackup;
use App\Support\Backup\RestoreStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

/**
 * Restoring a backup from the screen. Mother admin only.
 *
 * The restore itself runs in the background (App\Jobs\RunBackupRestore): it takes minutes, and a web request is cut
 * after about 100 seconds. This screen queues it, then shows how it is going from the status file.
 */
class RestoreBackupController extends Controller
{
    /** The most a restore upload may be (the web server and PHP stop a bigger one anyway: 300 MB). */
    private const MAX_UPLOAD_KB = 307200;

    public function index(Request $request): Response|JsonResponse
    {
        $this->motherOnly($request);

        // The page asks for the status alone, in the background, while a restore runs (while the site is closed it gets a 503 and tries again).
        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(RestoreStatus::read());
        }

        return Inertia::render('Admin/Configuration/Restore', [
            'backups' => collect(File::glob($this->folder().'/*.zip'))->sortDesc()->values()->map(fn (string $path): array => [
                'name' => basename($path),
                'megabytes' => round(filesize($path) / 1048576, 1),
            ])->all(),
            'status' => RestoreStatus::read(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->motherOnly($request);
        $validated = $request->validate([
            'confirm' => ['required', 'in:RESTORE'],
            'name' => ['nullable', 'required_without:upload', 'string', 'regex:/^[A-Za-z0-9_\-]+\.zip$/'],
            'upload' => ['nullable', 'file', 'mimes:zip', 'max:'.self::MAX_UPLOAD_KB],
        ]);

        $upload = $request->file('upload');
        $path = $upload?->getRealPath() ?: $this->folder().'/'.($validated['name'] ?? '');

        if (! is_file($path)) {
            return back()->withErrors(['name' => 'That backup is no longer here.']);
        }

        $busy = 'A backup or restore is already running. Wait for it to finish, then try again.';

        try {
            // Held for a moment: checking that nothing is going on and queueing the restore is one step, so two clicks cannot both queue one.
            $start = BackupLock::acquire('start');

            if ($start === null || BackupLock::busy() || RestoreStatus::active()) {
                $start?->release();

                return back()->withErrors(['name' => $busy]);
            }
        } catch (Throwable $e) {
            report($e);

            return back()->withErrors(['name' => 'The restore could not be started: the backups folder cannot be written to. Check its permissions.']);
        }

        $copy = null;

        try {
            // An upload is gone when this request ends: keep a copy where the background job can reach it.
            if ($upload !== null) {
                File::ensureDirectoryExists($this->folder().'/uploads', 02770);
                // (the queue worker may be another user of the same group, and removes the copy afterwards; the leading 2 keeps the group)
                @chmod($this->folder().'/uploads', 02770);
                $copy = $this->folder().'/uploads/'.Str::uuid().'.zip';
                File::copy($path, $copy);
            }

            $label = $upload !== null ? Str::limit($upload->getClientOriginalName(), 100, '') : (string) $validated['name'];
            RestoreStatus::queued($label, $request->user('admin')->name);
            RunBackupRestore::dispatch($copy ?? $path, $label, $request->user('admin')->email, $copy !== null);
        } catch (Throwable $e) {
            report($e);
            $copy === null || File::delete($copy);
            RestoreStatus::failed('The restore could not be queued. Check that the queue is running, then try again.');

            return back()->withErrors(['name' => 'The restore could not be queued. Check that the queue is running, then try again.']);
        } finally {
            $start->release();
        }

        return back()->with('success', 'The restore is queued. It runs in the background: the site closes for a moment while the data is replaced, and this page shows how it is going.');
    }

    private function folder(): string
    {
        return RestoreBackup::folderPath();
    }

    private function motherOnly(Request $request): void
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin(), 403);
    }
}
