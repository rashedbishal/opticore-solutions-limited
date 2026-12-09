<?php

namespace App\Support\Tenancy;

use App\Models\User;

/**
 * Who the current request acts for, as far as tenancy goes.
 *
 * - A signed-in client (`web` guard) acts for their company; a client with no
 *   company sees no tenant data at all (fail closed).
 * - Staff (`admin` guard), console commands, queue jobs and guests are not
 *   restricted by the tenant filter. Staff access is limited by permissions,
 *   and tenant tables are never served to guests.
 */
class CurrentCompany
{
    /**
     * @return array{restricted: bool, id: string|null}
     */
    public static function resolve(): array
    {
        $user = auth('web')->user();

        if (! $user instanceof User) {
            return ['restricted' => false, 'id' => null];
        }

        return ['restricted' => true, 'id' => $user->company_id];
    }

    public static function id(): ?string
    {
        return self::resolve()['id'];
    }
}
