<?php

namespace App\Support\Finance;

use App\Models\Admin;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Year-end closing: the books are locked up to a date. Closing is for Super
 * Admins; only the mother admin reopens, with a reason.
 */
class BooksLock
{
    public static function lockedThrough(): ?CarbonImmutable
    {
        $date = DB::table('books_locks')->orderByDesc('id')->value('locked_through');

        return $date === null ? null : CarbonImmutable::parse($date);
    }

    public function close(CarbonImmutable $through, Admin $by): void
    {
        if (! ($by->is_super_admin || $by->full_access)) {
            throw ValidationException::withMessages(['through' => 'Only a Super Admin can close a year.']);
        }

        if ($through->isFuture()) {
            throw ValidationException::withMessages(['through' => 'A year can only be closed after it has ended.']);
        }

        $current = self::lockedThrough();

        if ($current !== null && $through->lte($current)) {
            throw ValidationException::withMessages(['through' => "The books are already closed through {$current->toDateString()}."]);
        }

        DB::table('books_locks')->insert(['locked_through' => $through->toDateString(), 'by_name' => $by->name, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function reopen(string $reason, Admin $by): void
    {
        if (! $by->isMotherAdmin()) {
            throw ValidationException::withMessages(['reason' => 'Only the mother admin can reopen closed books.']);
        }

        DB::table('books_locks')->insert(['locked_through' => null, 'by_name' => $by->name, 'reason' => $reason, 'created_at' => now(), 'updated_at' => now()]);
    }

    /**
     * @return array<int, array{through: string|null, by: string, reason: string|null, at: string}>
     */
    public function history(): array
    {
        return DB::table('books_locks')->orderByDesc('id')->limit(20)->get()->map(fn ($r): array => ['through' => $r->locked_through, 'by' => $r->by_name, 'reason' => $r->reason, 'at' => substr((string) $r->created_at, 0, 10)])->all();
    }
}
