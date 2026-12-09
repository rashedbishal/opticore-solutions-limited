<?php

namespace App\Support\Clients;

use App\Mail\VerificationCodeMail;
use App\Models\EmailVerificationCode;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\Mail;

/**
 * 6-digit email verification (Tier 1 CLI-07, CLI-08): valid 10 minutes, five
 * wrong tries, a new code only every 60 seconds. A new code resets the tries.
 * Limits come from config/email_verification.php.
 */
class EmailVerificationCodes
{
    public const VERIFIED = 'verified';

    public const INVALID = 'invalid';

    public const EXPIRED = 'expired';

    public const LOCKED = 'locked';

    public const MISSING = 'missing';

    /**
     * Seconds the person must still wait before another code can be sent, or 0.
     */
    public function secondsUntilResend(User $user): int
    {
        $existing = EmailVerificationCode::where('user_id', $user->id)->first();

        if ($existing === null) {
            return 0;
        }

        $elapsed = (int) abs(now()->diffInSeconds($existing->last_sent_at, false));
        $wait = (int) config('email_verification.resend_seconds') - $elapsed;

        return max(0, $wait);
    }

    /**
     * Create and email a fresh code. Returns the seconds to wait if one was
     * sent too recently (nothing is sent then), otherwise 0.
     */
    public function send(User $user): int
    {
        $wait = $this->secondsUntilResend($user);

        if ($wait > 0) {
            return $wait;
        }

        $length = (int) config('email_verification.length');
        $code = str_pad((string) random_int(0, (10 ** $length) - 1), $length, '0', STR_PAD_LEFT);

        EmailVerificationCode::updateOrCreate(
            ['user_id' => $user->id],
            [
                'code_hash' => $this->hash($code),
                'attempts' => 0,
                'expires_at' => now()->addMinutes((int) config('email_verification.ttl_minutes')),
                'last_sent_at' => now(),
            ],
        );

        Mail::to($user->email)->queue(new VerificationCodeMail(
            recipientName: $user->name,
            code: $code,
            minutes: (int) config('email_verification.ttl_minutes'),
        ));

        return 0;
    }

    /**
     * @return self::VERIFIED|self::INVALID|self::EXPIRED|self::LOCKED|self::MISSING
     */
    public function verify(User $user, string $code): string
    {
        $record = EmailVerificationCode::where('user_id', $user->id)->first();

        if ($record === null) {
            return self::MISSING;
        }

        if ($record->expires_at->isPast()) {
            return self::EXPIRED;
        }

        if ($record->attempts >= (int) config('email_verification.max_attempts')) {
            return self::LOCKED;
        }

        if (! hash_equals($record->code_hash, $this->hash(trim($code)))) {
            $record->increment('attempts');

            return $record->attempts >= (int) config('email_verification.max_attempts')
                ? self::LOCKED
                : self::INVALID;
        }

        if ($user->markEmailAsVerified()) {
            event(new Verified($user));
        }

        $record->delete();

        return self::VERIFIED;
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }
}
