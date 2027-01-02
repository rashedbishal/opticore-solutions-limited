<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Leave is counted in whole days. Half-day leave, hourly leave and the "half-day after" payroll rule are gone, so their
     * columns go too, and the day counts become integers. A fractional allowance or request is rounded UP to the next whole day
     * (the project lead's rule); the old values are kept in a file beside the backups, so it can be undone by hand.
     */
    public function up(): void
    {
        $db = DB::connection('admin');
        $schema = Schema::connection('admin');
        $old = [
            'leave_entitlements' => $db->table('leave_entitlements')->whereRaw('days <> floor(days)')->pluck('days', 'id')->all(),
            'leave_requests' => $db->table('leave_requests')->whereRaw('days <> floor(days)')->pluck('days', 'id')->all(),
        ];

        $db->statement('ALTER TABLE leave_entitlements ALTER COLUMN days TYPE integer USING ceil(days)::integer');
        $db->statement('ALTER TABLE leave_requests ALTER COLUMN days TYPE integer USING ceil(days)::integer');

        if ($old['leave_entitlements'] !== [] || $old['leave_requests'] !== []) {
            Storage::disk('local')->put('backups/leave-days-before-whole.json', json_encode(['changed_at' => now()->toIso8601String()] + $old, JSON_PRETTY_PRINT));
        }

        foreach ([['leave_requests', ['half_day', 'hours']], ['attendance_settings', ['leave_min_unit', 'leave_hour_step', 'leave_hours_per_day', 'half_day_after']]] as [$table, $columns]) {
            $present = array_values(array_filter($columns, fn (string $c): bool => $schema->hasColumn($table, $c)));

            if ($present !== []) {
                $schema->table($table, fn (Blueprint $t) => $t->dropColumn($present));
            }
        }
    }

    public function down(): void
    {
        $schema = Schema::connection('admin');

        $schema->table('leave_requests', function (Blueprint $table) {
            $table->boolean('half_day')->default(false);
            $table->decimal('hours', 5, 2)->nullable();
        });
        $schema->table('attendance_settings', function (Blueprint $table) {
            $table->decimal('leave_min_unit', 3, 1)->default(0.5);
            $table->decimal('leave_hour_step', 3, 1)->nullable();
            $table->decimal('leave_hours_per_day', 4, 1)->default(8);
            $table->string('half_day_after', 5)->nullable();
        });
        DB::connection('admin')->statement('ALTER TABLE leave_entitlements ALTER COLUMN days TYPE numeric(5,1)');
        DB::connection('admin')->statement('ALTER TABLE leave_requests ALTER COLUMN days TYPE numeric(7,4)');
    }
};
