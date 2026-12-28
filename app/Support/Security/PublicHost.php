<?php

namespace App\Support\Security;

/**
 * Whether a host name leads to the public internet. Used before the server
 * calls an address that a person supplied, so it cannot be pointed at our own
 * network.
 */
class PublicHost
{
    public const PUBLIC = 'public';

    public const INTERNAL = 'internal';

    public const UNKNOWN = 'unknown';

    public function check(string $host): string
    {
        $host = rtrim(strtolower(trim($host, '[]')), '.');

        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return $this->isPublicAddress($host) ? self::PUBLIC : self::INTERNAL;
        }

        // A name needs a real ending: this also refuses short number forms such as 127.1.
        if (! str_contains($host, '.') || preg_match('/\.(\d+|0x[0-9a-f]+|localhost|local|internal|lan|home\.arpa)$/', $host) === 1) {
            return self::INTERNAL;
        }

        $addresses = $this->resolve($host);

        if ($addresses === []) {
            return self::UNKNOWN;
        }

        return array_filter($addresses, fn (string $address): bool => ! $this->isPublicAddress($address)) === [] ? self::PUBLIC : self::INTERNAL;
    }

    /**
     * @return array<int, string> every address the name points to
     */
    protected function resolve(string $host): array
    {
        $v6 = rescue(fn (): array => array_column(dns_get_record($host, DNS_AAAA) ?: [], 'ipv6'), [], false);

        return array_merge(gethostbynamel($host) ?: [], $v6);
    }

    private function isPublicAddress(string $address): bool
    {
        return filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_GLOBAL_RANGE) !== false;
    }
}
