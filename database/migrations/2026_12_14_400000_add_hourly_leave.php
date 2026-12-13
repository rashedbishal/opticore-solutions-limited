<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Hourly leave: an admin turns it on with a step (1 h or 30 min) and says how
     * many hours make one leave day. A request keeps its hours and the days
     * they come to (more decimals than before, as 1 h of 8 is 0.125 day).
     */
    public function up(): void
    {
        $schema = Schema::connection('admin');

        if (! $schema->hasColumn('attendance_settings', 'leave_hour_step')) {
            $schema->table('attendance_settings', function (Blueprint $table) {
                $table->decimal('leave_hour_step', 3, 1)->nullable(); // null = hourly leave off
                $table->decimal('leave_hours_per_day', 4, 1)->default(8);
            });
        }

        if (! $schema->hasColumn('leave_requests', 'hours')) {
            $schema->table('leave_requests', function (Blueprint $table) {
                $table->decimal('hours', 5, 2)->nullable();
            });
            $schema->table('leave_requests', function (Blueprint $table) {
                $table->decimal('days', 7, 4)->change();
            });
        }
    }

    public function down(): void
    {
        $schema = Schema::connection('admin');

        if ($schema->hasColumn('leave_requests', 'hours')) {
            $schema->table('leave_requests', fn (Blueprint $table) => $table->dropColumn('hours'));
        }

        if ($schema->hasColumn('attendance_settings', 'leave_hour_step')) {
            $schema->table('attendance_settings', fn (Blueprint $table) => $table->dropColumn(['leave_hour_step', 'leave_hours_per_day']));
        }
    }
};
