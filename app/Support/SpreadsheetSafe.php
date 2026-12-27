<?php

namespace App\Support;

/**
 * Text that starts with = + - @ (or a tab or return) is read by a spreadsheet as a formula. Names and bank names are typed by
 * people, so every exported text cell goes through here: it gets a leading quote and shows as plain text.
 */
class SpreadsheetSafe
{
    public static function text(mixed $value): mixed
    {
        if (! is_string($value) || $value === '') {
            return $value;
        }

        return in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true) ? "'".$value : $value;
    }
}
