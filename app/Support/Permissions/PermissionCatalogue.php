<?php

namespace App\Support\Permissions;

use App\Models\Permission;
use App\Models\Role;
use App\Support\AdminPermissions;
use App\Support\AdminSections;

/**
 * Keeps the permissions table in step with the code (PRM-01, PRM-12): one permission per CMS module
 * (the old `AdminPermissions` keys), one per scoped permission, and one empty "section role" per CMS section.
 * A section role carries no permissions of its own; it only lets the person into that section's page, while
 * the modules inside still need their own permissions.
 */
class PermissionCatalogue
{
    public const GUARD = 'admin';

    private static bool $ensured = false;

    /** Creates whatever is missing. Cheap after the first call in a process. */
    public static function ensure(): void
    {
        if (self::$ensured) {
            return;
        }

        foreach (AdminPermissions::grantableKeys() as $key) {
            Permission::findOrCreate($key, self::GUARD);
        }

        foreach (AdminSections::keys() as $section) {
            Role::findOrCreate(self::sectionRoleName($section), self::GUARD);
        }

        self::$ensured = true;
    }

    /** For tests and the migration, where the tables may have been emptied. */
    public static function forget(): void
    {
        self::$ensured = false;
    }

    public static function sectionRoleName(string $sectionKey): string
    {
        foreach (AdminSections::all() as $section) {
            if ($section['key'] === $sectionKey) {
                return $section['role'];
            }
        }

        return $sectionKey;
    }

    /** @return array<string, string> section key => role name */
    public static function sectionRoleNames(): array
    {
        $names = [];

        foreach (AdminSections::all() as $section) {
            $names[$section['key']] = $section['role'];
        }

        return $names;
    }

    public static function isSectionRole(string $roleName): bool
    {
        return in_array($roleName, self::sectionRoleNames(), true);
    }
}
