<?php

namespace App\Support\Ai;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class GeminiProvider implements AiProvider
{
    public function reply(string $instructions, array $history): ?string
    {
        $key = config('services.gemini.key');

        if (blank($key)) {
            return null;
        }

        try {
            // The key goes in a header, never in the address, so it stays out of logs.
            $response = Http::timeout(30)->withHeaders(['x-goog-api-key' => $key])->post(
                'https://generativelanguage.googleapis.com/v1beta/models/'.config('ai.gemini_model').':generateContent',
                [
                    'systemInstruction' => ['parts' => [['text' => $instructions]]],
                    'contents' => array_map(fn (array $turn): array => [
                        'role' => $turn['from'] === 'client' ? 'user' : 'model',
                        'parts' => [['text' => $turn['text']]],
                    ], $history),
                    'generationConfig' => ['maxOutputTokens' => 1024, 'temperature' => 0.3],
                ],
            );

            $text = $response->successful() ? $response->json('candidates.0.content.parts.0.text') : null;

            return is_string($text) && trim($text) !== '' ? trim($text) : null;
        } catch (Throwable $e) {
            Log::warning('AI request failed.', ['message' => $e->getMessage()]);

            return null;
        }
    }
}
