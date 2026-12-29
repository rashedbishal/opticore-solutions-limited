<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('logs:prune')]
#[Description('Delete the dated application log files (laravel-YYYY-MM-DD.log) older than the days kept (LOG_DAILY_DAYS, 15).')]
class PruneOldLogs extends Command
{
    public function handle(): int
    {
        $days = max(1, (int) config('logging.channels.daily.days', 15));
        $path = (string) config('logging.channels.daily.path', storage_path('logs/laravel.log'));
        $directory = dirname($path);
        $base = pathinfo($path, PATHINFO_FILENAME);
        // The day after which a file is too old: a file for today minus $days days is kept, older ones go.
        $oldest = now()->subDays($days)->format('Y-m-d');
        $deleted = 0;

        // By the date in the name (not the modified time), so only the daily channel's own files are ever touched.
        foreach (glob($directory.DIRECTORY_SEPARATOR.$base.'-*.log') ?: [] as $file) {
            if (preg_match('/-(\d{4}-\d{2}-\d{2})\.log$/', basename($file), $m) !== 1) {
                continue;
            }

            if ($m[1] < $oldest && is_file($file) && @unlink($file)) {
                $deleted++;
            }
        }

        $this->line("Deleted {$deleted} log file(s) older than {$days} days.");

        return self::SUCCESS;
    }
}
