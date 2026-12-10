<?php

namespace App\Support\Security;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * The actions a Super Admin can ask for a written reason on, and which of them
 * are switched on.
 */
class ActionReasons
{
    /** @var array<string, string> route name => what it does */
    public const ACTIONS = [
        'admin.invoices.void' => 'Cancel an invoice',
        'admin.invoices.credit-notes.store' => 'Give a credit note',
        'admin.invoices.orders.cancel' => 'Cancel an order',
        'admin.invoices.orders.refund' => 'Record a refund',
        'admin.payroll.salary' => 'Change a salary',
        'admin.payroll.adjust' => 'Change one month\'s pay',
        'admin.companies.suspend' => 'Suspend a client company',
        'admin.companies.merge' => 'Merge companies',
        'admin.employees.offboarding.start' => 'Start someone\'s leaving',
        'admin.users.destroy' => 'Delete an admin account',
    ];

    /**
     * @return array<int, string>
     */
    public static function required(): array
    {
        return Cache::rememberForever('reason_requirements', fn (): array => DB::table('reason_requirements')->pluck('route')->all());
    }

    /**
     * @param  array<int, string>  $routes
     */
    public static function set(array $routes): void
    {
        DB::transaction(function () use ($routes): void {
            DB::table('reason_requirements')->delete();
            DB::table('reason_requirements')->insert(array_map(
                fn (string $route): array => ['route' => $route, 'created_at' => now(), 'updated_at' => now()],
                array_values(array_intersect(array_keys(self::ACTIONS), $routes)),
            ));
        });
        Cache::forget('reason_requirements');
    }
}
