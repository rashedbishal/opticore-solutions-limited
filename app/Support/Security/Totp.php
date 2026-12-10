<?php

namespace App\Support\Security;

/**
 * Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 seconds), the kind
 * every authenticator app understands.
 */
class Totp
{
    private const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    private const PERIOD = 30;

    public static function newSecret(): string
    {
        return self::base32(random_bytes(20));
    }

    public static function uri(string $secret, string $account): string
    {
        return 'otpauth://totp/'.rawurlencode("Opticore:{$account}").'?secret='.$secret.'&issuer=Opticore&digits=6&period='.self::PERIOD;
    }

    /**
     * The time step the code belongs to, or null if it is wrong. A step at or
     * before `$lastStep` is refused, so a code cannot be used twice.
     */
    public static function verify(string $secret, string $code, ?int $lastStep = null, ?int $now = null): ?int
    {
        $code = preg_replace('/\s+/', '', $code);

        if (! is_string($code) || preg_match('/^\d{6}$/', $code) !== 1) {
            return null;
        }

        $current = intdiv($now ?? now()->getTimestamp(), self::PERIOD);

        // One step either side allows for a phone clock that is a little off.
        foreach ([$current - 1, $current, $current + 1] as $step) {
            if (($lastStep === null || $step > $lastStep) && hash_equals(self::code($secret, $step), $code)) {
                return $step;
            }
        }

        return null;
    }

    public static function code(string $secret, int $step): string
    {
        $hash = hash_hmac('sha1', pack('J', $step), self::decode($secret), true);
        $offset = ord($hash[19]) & 0x0F;
        $number = unpack('N', substr($hash, $offset, 4))[1] & 0x7FFFFFFF;

        return str_pad((string) ($number % 1_000_000), 6, '0', STR_PAD_LEFT);
    }

    private static function base32(string $bytes): string
    {
        $bits = '';

        foreach (str_split($bytes) as $byte) {
            $bits .= str_pad(decbin(ord($byte)), 8, '0', STR_PAD_LEFT);
        }

        return implode('', array_map(fn (string $chunk): string => self::ALPHABET[bindec(str_pad($chunk, 5, '0'))], str_split($bits, 5)));
    }

    private static function decode(string $secret): string
    {
        $bits = '';

        foreach (str_split(strtoupper($secret)) as $char) {
            $value = strpos(self::ALPHABET, $char);

            if ($value !== false) {
                $bits .= str_pad(decbin($value), 5, '0', STR_PAD_LEFT);
            }
        }

        $bytes = '';

        foreach (str_split($bits, 8) as $chunk) {
            if (strlen($chunk) === 8) {
                $bytes .= chr((int) bindec($chunk));
            }
        }

        return $bytes;
    }
}
