<?php

namespace App\Support\Deferred;

/**
 * One kind of deferred work. It must be safe to run twice.
 */
interface DeferredHandler
{
    /**
     * @param  array<string, mixed>  $payload
     */
    public function handle(array $payload): void;
}
