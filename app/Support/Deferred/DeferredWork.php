<?php

namespace App\Support\Deferred;

use App\Jobs\RunDeferredTask;
use App\Models\Admin;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Saves the "to-do note" and runs it in the background (ARC-06).
 */
class DeferredWork
{
    /** @var array<string, class-string<DeferredHandler>> */
    public const HANDLERS = [
        'staff_left' => StaffLeftCleanup::class,
    ];

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function queue(string $type, array $payload): int
    {
        $id = DB::table('deferred_tasks')->insertGetId(['type' => $type, 'payload' => json_encode($payload), 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()]);

        // After the surrounding save is final, so the job always sees it.
        DB::afterCommit(fn () => RunDeferredTask::dispatch($id));

        return $id;
    }

    public static function run(int $id): void
    {
        $task = DB::table('deferred_tasks')->where('id', $id)->where('status', 'pending')->first();

        if ($task === null) {
            return;
        }

        $handler = self::HANDLERS[$task->type] ?? null;

        if ($handler === null) {
            throw new \RuntimeException("No handler for deferred work [{$task->type}].");
        }

        app($handler)->handle((array) json_decode($task->payload, true));

        DB::table('deferred_tasks')->where('id', $id)->update(['status' => 'done', 'done_at' => now(), 'last_error' => null, 'updated_at' => now()]);
    }

    public static function failed(int $id, Throwable $e): void
    {
        $task = DB::table('deferred_tasks')->where('id', $id)->first();
        DB::table('deferred_tasks')->where('id', $id)->update(['attempts' => ($task->attempts ?? 0) + 1, 'last_error' => mb_substr($e->getMessage(), 0, 500), 'updated_at' => now()]);
    }

    /**
     * Staff are told once it has failed for good.
     */
    public static function giveUp(int $id, Throwable $e): void
    {
        self::failed($id, $e);
        DB::table('deferred_tasks')->where('id', $id)->update(['status' => 'failed']);
        $type = (string) DB::table('deferred_tasks')->where('id', $id)->value('type');

        Admin::query()->whereNull('disabled_at')->where('is_super_admin', true)->get()->each(fn (Admin $a) => rescue(fn () => app(OrderNotifications::class)->toStaff(
            $a, "Background work failed: {$type}", 'A background job did not finish', ["Task #{$id} ({$type}) failed after several tries: {$e->getMessage()}"], 'Open the application log', url('/admin/application-log'),
        )));
    }
}
