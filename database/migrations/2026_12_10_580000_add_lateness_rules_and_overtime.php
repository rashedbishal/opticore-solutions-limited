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
     * Half days and the effect of lateness are set by an admin (ATT-09,
     * ATT-14); both are off until set. Extra hours are recorded for
     * information only, with no pay (ATT-25, ATT-27).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('overtime_entries')) {
            return;
        }

        Schema::connection('admin')->table('attendance_settings', function (Blueprint $table) {
            $table->string('half_day_after', 5)->nullable(); // arriving later than this is half a day
            $table->unsignedSmallInteger('lates_per_deducted_day')->default(0); // 0 = lateness costs nothing
        });

        Schema::connection('admin')->create('overtime_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('work_date');
            $table->decimal('hours', 4, 2);
            $table->string('note');
            $table->timestamps();

            $table->unique(['employee_id', 'work_date']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('overtime_entries');
        Schema::connection('admin')->table('attendance_settings', function (Blueprint $table) {
            $table->dropColumn(['half_day_after', 'lates_per_deducted_day']);
        });
    }
};
