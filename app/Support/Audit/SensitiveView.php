<?php

namespace App\Support\Audit;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * Notes that someone looked at a sensitive record (AUD-04), once per person and
 * record in ten minutes so reloading does not flood the history.
 */
class SensitiveView
{
    public static function record(Model $subject): void
    {
        rescue(function () use ($subject): void {
            $viewer = auth('admin')->id();

            if ($viewer !== null && Cache::add('viewed:'.$viewer.':'.$subject->getMorphClass().':'.$subject->getKey(), true, 600)) {
                app(AuditLogger::class)->viewed($subject);
            }
        });
    }
}
