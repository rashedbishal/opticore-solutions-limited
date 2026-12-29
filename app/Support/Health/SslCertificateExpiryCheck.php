<?php

namespace App\Support\Health;

use Closure;
use Illuminate\Support\Facades\Cache;
use Spatie\Health\Checks\Check;
use Spatie\Health\Checks\Result;

/**
 * Days left on the site's own HTTPS certificate. The certificate is read over the network at most every 6 hours
 * (a failed read is retried after 30 minutes), so the every-minute health run never waits on a connection.
 * Outside production, or for a site that is not on https, there is nothing to check.
 */
class SslCertificateExpiryCheck extends Check
{
    private const string CACHE_KEY = 'health:ssl-certificate-expiry';

    protected int $warnWhenDaysLeft = 21;

    protected int $failWhenDaysLeft = 7;

    /** @var (Closure(string): ?int)|null */
    protected ?Closure $resolver = null;

    public function warnWhenDaysLeft(int $days): self
    {
        $this->warnWhenDaysLeft = $days;

        return $this;
    }

    public function failWhenDaysLeft(int $days): self
    {
        $this->failWhenDaysLeft = $days;

        return $this;
    }

    /**
     * Replaces the network read; gets the host, returns the expiry as a timestamp (or null if it could not be read).
     *
     * @param  Closure(string): ?int  $resolver
     */
    public function readExpiryUsing(Closure $resolver): self
    {
        $this->resolver = $resolver;

        return $this;
    }

    public function run(): Result
    {
        $result = Result::make();
        $url = parse_url((string) config('app.url'));
        $host = $url['host'] ?? null;

        if ($host === null || ($url['scheme'] ?? '') !== 'https' || (! $this->resolver && ! app()->isProduction())) {
            return $result->ok('Nothing to check here.')->shortSummary('Skipped');
        }

        $expires = $this->expiry($host);

        if ($expires === null) {
            return $result->warning("The certificate of {$host} could not be read.")->shortSummary('Unreadable');
        }

        $days = (int) floor(($expires - time()) / 86400);
        $result->meta(['host' => $host, 'days_left' => $days])->shortSummary("{$days} days");

        return match (true) {
            $days < $this->failWhenDaysLeft => $result->failed($days < 0 ? "The certificate of {$host} has expired." : "The certificate of {$host} expires in {$days} days."),
            $days < $this->warnWhenDaysLeft => $result->warning("The certificate of {$host} expires in {$days} days."),
            default => $result->ok("The certificate of {$host} is valid for {$days} more days."),
        };
    }

    private function expiry(string $host): ?int
    {
        $known = Cache::get(self::CACHE_KEY);

        if (is_array($known) && ($known['host'] ?? null) === $host) {
            return $known['expires'];
        }

        $expires = $this->resolver ? ($this->resolver)($host) : $this->readFromNetwork($host);
        Cache::put(self::CACHE_KEY, ['host' => $host, 'expires' => $expires], $expires === null ? now()->addMinutes(30) : now()->addHours(6));

        return $expires;
    }

    private function readFromNetwork(string $host): ?int
    {
        // Only the dates are read, so the chain is not judged here. Both the connection and the handshake give up after 5 seconds.
        $context = stream_context_create(['ssl' => ['capture_peer_cert' => true, 'verify_peer' => false, 'verify_peer_name' => false, 'SNI_enabled' => true, 'peer_name' => $host]]);
        $socket = @stream_socket_client("tcp://{$host}:443", $code, $message, 5, STREAM_CLIENT_CONNECT, $context);

        if ($socket === false) {
            return null;
        }

        stream_set_timeout($socket, 5);

        if (@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
            fclose($socket);

            return null;
        }

        $certificate = stream_context_get_params($socket)['options']['ssl']['peer_certificate'] ?? null;
        fclose($socket);
        $parsed = $certificate !== null ? openssl_x509_parse($certificate) : false;

        return is_array($parsed) ? (int) $parsed['validTo_time_t'] : null;
    }
}
