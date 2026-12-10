<?php

namespace App\Support\Ai;

/**
 * The one thing the app asks of an AI service, so the provider can be swapped.
 */
interface AiProvider
{
    /**
     * @param  array<int, array{from: 'client'|'agency', text: string}>  $history  oldest first
     * @return string|null null when the service could not answer
     */
    public function reply(string $instructions, array $history): ?string;
}
