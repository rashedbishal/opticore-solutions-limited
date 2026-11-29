<?php

namespace App\Leads\Services\Meta;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Every call this app makes to Meta's Graph API (Facebook, Instagram,
 * WhatsApp), with the same endpoints and versions as OptiFin. Callers get
 * plain values back; a network failure never throws past this class
 * unless noted.
 */
class MetaGraph
{
    private const GRAPH = 'https://graph.facebook.com';

    /**
     * A Messenger sender's name and picture, cached for a day.
     *
     * @return array{name: string|null, profile_pic: string|null}
     */
    public function facebookProfile(string $psid, ?string $pageAccessToken): array
    {
        return $this->cachedProfile("fb_profile_{$psid}", $pageAccessToken, function (string $token) use ($psid): Response {
            return Http::timeout(5)->get(self::GRAPH."/{$psid}", ['fields' => 'first_name,last_name,name,profile_pic', 'access_token' => $token]);
        }, function (Response $response): ?string {
            $name = $response->json('name');

            if (is_string($name) && $name !== '') {
                return $name;
            }

            $full = trim(($response->json('first_name') ?? '').' '.($response->json('last_name') ?? ''));

            return $full !== '' ? $full : null;
        });
    }

    /**
     * An Instagram sender's name (or username) and picture, cached for a day.
     *
     * @return array{name: string|null, profile_pic: string|null}
     */
    public function instagramProfile(string $igsid, ?string $accessToken, string $authMode): array
    {
        $host = $authMode === 'instagram' ? 'https://graph.instagram.com' : self::GRAPH;

        return $this->cachedProfile("ig_profile_{$igsid}", $accessToken, function (string $token) use ($host, $igsid): Response {
            return Http::timeout(5)->get("{$host}/{$igsid}", ['fields' => 'name,username,profile_pic', 'access_token' => $token]);
        }, function (Response $response): ?string {
            $name = $response->json('name') ?? $response->json('username');

            return is_string($name) && $name !== '' ? $name : null;
        });
    }

    /**
     * A Lead Ads submission's answers, or null when Meta won't give them.
     *
     * @return array{field_data: array<int, mixed>, ad_id: mixed}|null
     */
    public function leadgen(string $leadgenId, string $accessToken): ?array
    {
        try {
            $response = Http::timeout(10)->get(self::GRAPH."/v20.0/{$leadgenId}", ['access_token' => $accessToken]);
        } catch (ConnectionException $e) {
            Log::warning("Facebook lead ad [{$leadgenId}] fetch could not connect: {$e->getMessage()}");

            return null;
        }

        if (! $response->successful()) {
            if ((int) $response->json('error.code') === 100 && (int) $response->json('error.error_subcode') === 33) {
                Log::warning("Facebook lead ad [{$leadgenId}] fetch denied — leads_retrieval needs Advanced Access, or the submitter isn't added as a Tester/Developer on the app.");
            } else {
                Log::warning("Facebook lead ad [{$leadgenId}] fetch failed: HTTP {$response->status()} {$response->body()}");
            }

            return null;
        }

        return ['field_data' => $response->json('field_data') ?? [], 'ad_id' => $response->json('ad_id')];
    }

    public function leadFormName(string $formId, string $accessToken): ?string
    {
        return $this->nameOf(self::GRAPH."/v20.0/{$formId}", ['fields' => 'name', 'access_token' => $accessToken], 'name');
    }

    public function pageName(string $pageId, string $accessToken): ?string
    {
        return $this->nameOf(self::GRAPH."/{$pageId}", ['fields' => 'id,name', 'access_token' => $accessToken], 'name');
    }

    /**
     * Subscribes a Facebook Page to this app for the given webhook fields
     * (e.g. "messages,messaging_postbacks" or "leadgen").
     *
     * Meta's POST /{page}/subscribed_apps REPLACES the app's field list, so
     * subscribing Messenger and Lead Ads separately would let whichever ran
     * last silently drop the other. The fields already subscribed for this
     * app are read first and merged with $fields (plus $alsoKeep, the fields
     * other active sources on the same Page need) into one POST.
     *
     * @param  array<int, string>  $alsoKeep
     * @return array{success: bool, error: string|null, fields: array<int, string>}
     */
    public function subscribePage(string $pageId, string $accessToken, string $fields, array $alsoKeep = [], ?string $appId = null): array
    {
        $merged = collect([...($this->pageSubscribedFields($pageId, $accessToken, $appId) ?? []), ...explode(',', $fields), ...$alsoKeep])
            ->map(fn ($field) => trim((string) $field))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $result = $this->subscribe(self::GRAPH."/{$pageId}/subscribed_apps", ['subscribed_fields' => implode(',', $merged), 'access_token' => $accessToken]);

        return [...$result, 'fields' => $merged];
    }

    /**
     * The webhook fields this app is currently subscribed to on a Page, or
     * null when Meta can't be asked. When several apps are subscribed, only
     * this app's entry counts (matched by the Meta App ID saved on the lead
     * source in the CMS); with no app id set, a lone entry is assumed ours.
     *
     * @return array<int, string>|null
     */
    public function pageSubscribedFields(string $pageId, string $accessToken, ?string $appId = null): ?array
    {
        try {
            $response = Http::timeout(10)->get(self::GRAPH."/{$pageId}/subscribed_apps", ['access_token' => $accessToken]);
        } catch (ConnectionException) {
            Log::warning("Facebook Page {$pageId}: could not read existing webhook subscriptions (no connection).");

            return null;
        }

        if (! $response->successful()) {
            Log::warning("Facebook Page {$pageId}: could not read existing webhook subscriptions: ".($response->json('error.message') ?? "HTTP {$response->status()}"));

            return null;
        }

        $apps = collect($response->json('data') ?? [])->filter(fn ($app) => is_array($app));
        $appId = (string) $appId;

        $ours = $appId !== ''
            ? $apps->first(fn (array $app) => (string) ($app['id'] ?? '') === $appId)
            : ($apps->count() === 1 ? $apps->first() : null);

        if ($ours === null && $apps->count() > 1) {
            Log::warning("Facebook Page {$pageId}: several apps are subscribed and no Meta App ID is set on the lead source, so existing fields could not be merged.");
        }

        $fields = $ours['subscribed_fields'] ?? [];

        return array_values(array_filter(is_array($fields) ? $fields : [], 'is_string'));
    }

    /**
     * Which app currently controls a Messenger thread (handover protocol),
     * or null when Meta can't say.
     */
    public function threadOwner(string $psid, string $pageAccessToken): ?string
    {
        try {
            $response = Http::withToken($pageAccessToken)->timeout(10)->get(self::GRAPH.'/v20.0/me/thread_owner', ['recipient' => $psid]);
        } catch (ConnectionException) {
            return null;
        }

        $owner = $response->successful() ? $response->json('data.0.thread_owner.app_id') : null;

        return $owner !== null ? (string) $owner : null;
    }

    /**
     * Takes control of a Messenger thread back from another app. Only works
     * when this app is the Page's primary receiver in Conversation routing.
     *
     * @return array{success: bool, error: string|null}
     */
    public function takeThreadControl(string $psid, string $pageAccessToken): array
    {
        try {
            $response = Http::withToken($pageAccessToken)->timeout(10)->post(self::GRAPH.'/v20.0/me/take_thread_control', [
                'recipient' => ['id' => $psid],
                'metadata' => 'Opticore CRM agent reply',
            ]);
        } catch (ConnectionException) {
            return ['success' => false, 'error' => 'Could not reach the Facebook Graph API.'];
        }

        if (! $response->successful() || $response->json('success') !== true) {
            return ['success' => false, 'error' => $response->json('error.message') ?? 'unknown error'];
        }

        return ['success' => true, 'error' => null];
    }

    /**
     * @return array{success: bool, error: string|null}
     */
    public function subscribeWhatsappBusinessAccount(string $wabaId, string $accessToken): array
    {
        return $this->subscribe(self::GRAPH."/{$wabaId}/subscribed_apps", ['access_token' => $accessToken]);
    }

    /**
     * @return array{ok: bool, name: string|null, error: string|null}
     */
    public function whatsappNumber(string $phoneNumberId, string $accessToken): array
    {
        return $this->lookup(self::GRAPH."/{$phoneNumberId}", ['fields' => 'verified_name,display_phone_number', 'access_token' => $accessToken], ['display_phone_number', 'verified_name']);
    }

    /**
     * @return array{ok: bool, name: string|null, error: string|null}
     */
    public function instagramAccount(string $accountId, string $accessToken, string $authMode): array
    {
        $host = $authMode === 'instagram' ? 'https://graph.instagram.com' : self::GRAPH;

        return $this->lookup("{$host}/{$accountId}", ['fields' => 'username,name', 'access_token' => $accessToken], ['username', 'name']);
    }

    /**
     * Meta's own description of a token (validity, expiry, scopes). Throws
     * ConnectionException when Meta can't be reached.
     */
    public function debugToken(string $token): Response
    {
        return Http::timeout(10)->get(self::GRAPH.'/debug_token', ['input_token' => $token, 'access_token' => $token]);
    }

    /** Throws ConnectionException when Instagram can't be reached. */
    public function instagramMe(string $token): Response
    {
        return Http::timeout(10)->get('https://graph.instagram.com/me', ['fields' => 'id', 'access_token' => $token]);
    }

    /** Throws ConnectionException when Meta can't be reached. */
    public function whatsappMediaLookup(string $mediaId, string $accessToken, ?string $phoneNumberId): Response
    {
        return Http::withToken($accessToken)->timeout(15)->get(self::GRAPH."/v21.0/{$mediaId}", array_filter(['phone_number_id' => $phoneNumberId]));
    }

    /**
     * @param  callable(string): Response  $request
     * @param  callable(Response): ?string  $name
     * @return array{name: string|null, profile_pic: string|null}
     */
    private function cachedProfile(string $cacheKey, ?string $token, callable $request, callable $name): array
    {
        $cached = Cache::get($cacheKey);

        if (is_array($cached)) {
            return [
                'name' => is_string($cached['name'] ?? null) ? $cached['name'] : null,
                'profile_pic' => is_string($cached['profile_pic'] ?? null) ? $cached['profile_pic'] : null,
            ];
        }

        $empty = ['name' => null, 'profile_pic' => null];

        if ($token === null || $token === '') {
            return $empty;
        }

        try {
            $response = $request($token);
        } catch (ConnectionException $e) {
            Log::warning("Meta profile lookup [{$cacheKey}] could not connect: {$e->getMessage()}");

            return $empty;
        }

        if (! $response->successful()) {
            // Meta's own reason (code, subcode, message) — never the token.
            Log::warning("Meta profile lookup [{$cacheKey}] failed: HTTP {$response->status()}", [
                'code' => $response->json('error.code'),
                'subcode' => $response->json('error.error_subcode'),
                'type' => $response->json('error.type'),
                'message' => $response->json('error.message'),
            ]);

            return $empty;
        }

        $picture = $response->json('profile_pic');
        $profile = [
            'name' => $name($response),
            'profile_pic' => is_string($picture) && $picture !== '' ? $picture : null,
        ];

        if ($profile['name'] !== null) {
            Cache::put($cacheKey, $profile, now()->addHours(24));
        }

        return $profile;
    }

    /**
     * @param  array<string, string>  $query
     */
    private function nameOf(string $url, array $query, string $key): ?string
    {
        try {
            $response = Http::timeout(10)->get($url, $query);
        } catch (ConnectionException) {
            return null;
        }

        $value = $response->successful() ? $response->json($key) : null;

        return is_string($value) && $value !== '' ? $value : null;
    }

    /**
     * @param  array<string, string>  $form
     * @return array{success: bool, error: string|null}
     */
    private function subscribe(string $url, array $form): array
    {
        try {
            $response = Http::asForm()->timeout(10)->post($url, $form);
        } catch (ConnectionException) {
            return ['success' => false, 'error' => 'Could not reach the Facebook Graph API.'];
        }

        if (! $response->successful() || $response->json('success') !== true) {
            return ['success' => false, 'error' => $response->json('error.message') ?? 'unknown error'];
        }

        return ['success' => true, 'error' => null];
    }

    /**
     * @param  array<string, string>  $query
     * @param  array<int, string>  $nameKeys
     * @return array{ok: bool, name: string|null, error: string|null}
     */
    private function lookup(string $url, array $query, array $nameKeys): array
    {
        try {
            $response = Http::timeout(10)->get($url, $query);
        } catch (ConnectionException) {
            return ['ok' => false, 'name' => null, 'error' => 'Could not reach Meta.'];
        }

        if (! $response->successful()) {
            return ['ok' => false, 'name' => null, 'error' => $response->json('error.message') ?? 'unknown error'];
        }

        foreach ($nameKeys as $key) {
            $value = $response->json($key);

            if (is_string($value) && $value !== '') {
                return ['ok' => true, 'name' => $value, 'error' => null];
            }
        }

        return ['ok' => true, 'name' => null, 'error' => null];
    }
}
