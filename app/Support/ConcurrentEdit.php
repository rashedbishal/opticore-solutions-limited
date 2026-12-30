<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Stops one staff member silently overwriting another's changes. An edit screen is given the record's `version` when
 * it opens and sends it back as `_version` when it saves; if the record changed in between, the save is refused with
 * a plain message and nothing is written. A request without `_version` is not checked.
 */
class ConcurrentEdit
{
    public static function version(Model $model): int
    {
        return (int) $model->getAttribute('updated_at')?->getTimestamp();
    }

    /**
     * @throws ValidationException
     */
    public static function guard(Request $request, Model $model): void
    {
        $sent = $request->input('_version');

        if ($sent === null || $sent === '' || ! is_numeric($sent)) {
            return;
        }

        if ((int) $sent !== self::version($model)) {
            throw ValidationException::withMessages([
                '_version' => 'Someone else changed this while you were editing it. Reload the page to see their changes, then make yours again. Nothing was saved.',
            ]);
        }
    }
}
