<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Backup\BackupLock;
use App\Support\DatabaseBackupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class ConfigurationController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Configuration/Index');
    }

    /**
     * Streams a zip of plain-SQL pg_dump backups for all three Postgres
     * databases (client and admin) — see DatabaseBackupService for why
     * pg_dump rather than a hand-rolled export.
     *
     * Mother admin only: the file holds everything, password hashes and salaries included.
     */
    public function downloadBackup(Request $request, DatabaseBackupService $backups): BinaryFileResponse|JsonResponse
    {
        abort_unless($request->user('admin')->isMotherAdmin(), 403);

        // One backup or restore at a time (a dump holds a database busy for minutes, and a restore drops its schema).
        try {
            $lock = BackupLock::acquire();
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => 'The backups folder cannot be written to, so no backup can be made. Check the server logs.'], 500);
        }

        if ($lock === null) {
            return response()->json(['message' => 'A backup or restore is already running. Wait for it to finish, then try again.'], 409);
        }

        // Each pg_dump already has its own 240s budget; this is the ceiling
        // for all three plus zipping, comfortably above that.
        set_time_limit(300);

        try {
            $zipPath = $backups->createZipArchive();
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Unable to generate the database backup. Please try again or check the server logs.',
            ], 500);
        } finally {
            $lock->release();
        }

        return response()->download($zipPath)->deleteFileAfterSend();
    }
}
