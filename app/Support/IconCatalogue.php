<?php

namespace App\Support;

/**
 * Every Lucide icon, read from public/data/lucide-icons.json (built by scripts/icons/build-lucide-icons.mjs; the
 * CMS icon picker reads the same file in the browser). A category's icon is the name of one of these. The value is
 * the icon's inner SVG markup on Lucide's 24 x 24 grid, which comes from the package itself, never from a user.
 */
class IconCatalogue
{
    /** @var array<string, string>|null */
    private static ?array $icons = null;

    /**
     * @return array<string, string>
     */
    public static function all(): array
    {
        if (self::$icons === null) {
            $file = public_path('data/lucide-icons.json');
            $data = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
            self::$icons = is_array($data) ? $data : [];
        }

        return self::$icons;
    }

    /**
     * @return list<string>
     */
    public static function names(): array
    {
        return array_keys(self::all());
    }

    public static function svg(?string $name): ?string
    {
        return $name !== null ? (self::all()[$name] ?? null) : null;
    }
}
