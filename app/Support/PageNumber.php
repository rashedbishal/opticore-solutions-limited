<?php

namespace App\Support;

use Illuminate\Http\Request;

/** The page a list was asked for, held inside what exists: the last item of the last page may just have gone. */
class PageNumber
{
    /**
     * @return array{page: int, last: int, total: int}
     */
    public static function of(Request $request, int $total, int $perPage): array
    {
        $last = max(1, (int) ceil($total / $perPage));
        $asked = $request->query('page');

        return ['page' => min($last, max(1, is_string($asked) ? (int) $asked : 1)), 'last' => $last, 'total' => $total];
    }
}
