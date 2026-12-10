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
     * Other people HR asks to mark someone for a month, each with a share of
     * the result (PERF-07).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('evaluation_participants')) {
            return;
        }

        Schema::connection('admin')->create('evaluation_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('period', 7);
            $table->foreignId('marker_employee_id')->constrained('employees')->cascadeOnDelete();
            $table->unsignedTinyInteger('weight'); // percent of the final result
            $table->decimal('score', 4, 2)->nullable();
            $table->string('comment', 1000)->nullable();
            $table->string('added_by_name')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'period', 'marker_employee_id'], 'evaluation_participant_unique');
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('evaluation_participants');
    }
};
