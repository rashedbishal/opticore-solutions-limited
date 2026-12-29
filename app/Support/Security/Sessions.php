<?php

namespace App\Support\Security;

use App\Models\Admin;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Remembers each staff sign-in so it can be ended from elsewhere.
 */
class Sessions
{
    public const KEY = 'staff_session_token';

    public function started(Login $event): void
    {
        if ($event->guard !== 'admin' || ! $event->user instanceof Admin || ! request()->hasSession()) {
            return;
        }

        rescue(function () use ($event): void {
            $token = Str::random(40);
            request()->session()->put(self::KEY, $token);

            DB::connection('admin')->table('admin_sessions')->insert([
                'admin_id' => $event->user->getKey(),
                'token_hash' => hash('sha256', $token),
                'ip_address' => request()->ip(),
                'user_agent' => mb_substr((string) request()->userAgent(), 0, 255),
                'last_seen_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });
    }

    /**
     * Ends every open sign-in of this account except the one making the request (null: all of them, as when the
     * password is reset from the command line).
     */
    public static function endOthers(Admin $admin, ?string $keepToken = null): void
    {
        DB::connection('admin')->table('admin_sessions')
            ->where('admin_id', $admin->getKey())
            ->whereNull('ended_at')
            ->when($keepToken !== null && $keepToken !== '', fn ($query) => $query->where('token_hash', '!=', hash('sha256', (string) $keepToken)))
            ->update(['ended_at' => now(), 'updated_at' => now()]);
    }

    /**
     * True when this sign-in was ended from elsewhere. Also notes it was used.
     */
    public static function ended(string $token): bool
    {
        $row = DB::connection('admin')->table('admin_sessions')->where('token_hash', hash('sha256', $token))->first(['id', 'ended_at', 'last_seen_at']);

        if ($row === null) {
            return false;
        }

        if ($row->ended_at === null && now()->subMinutes(2)->gt($row->last_seen_at)) {
            DB::connection('admin')->table('admin_sessions')->where('id', $row->id)->update(['last_seen_at' => now()]);
        }

        return $row->ended_at !== null;
    }
}
