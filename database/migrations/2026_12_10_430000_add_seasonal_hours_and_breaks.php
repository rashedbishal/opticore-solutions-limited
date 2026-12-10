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
     * Seasonal office hours with date ranges (ATT-06) and breaks (ATT-07: an
     * admin sets the allowed break; time over it is only recorded).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('attendance_seasons')) {
            return;
        }

        Schema::connection('admin')->create('attendance_seasons', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->date('from_date');
            $table->date('to_date');
            $table->string('office_start', 5);
            $table->string('office_end', 5);
            $table->timestamps();
        });

        Schema::connection('admin')->table('attendance_settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('break_minutes')->default(60);
        });

        Schema::connection('admin')->create('attendance_breaks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attendance_record_id')->constrained('attendance_records')->cascadeOnDelete();
            $table->timestamp('started_at');
            $table->timestamp('ended_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('attendance_breaks');
        Schema::connection('admin')->dropIfExists('attendance_seasons');
        Schema::connection('admin')->table('attendance_settings', function (Blueprint $table) {
            $table->dropColumn('break_minutes');
        });
    }
};
