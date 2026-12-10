<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Putting a project on hold (PRJ-13): approved by a Super Admin, and when it
     * ends the deadlines move by the number of days it lasted.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_holds')) {
            return;
        }

        Schema::create('project_holds', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->text('reason');
            $table->string('status', 12)->default('requested'); // requested | active | ended | rejected
            $table->string('requested_by_name')->nullable();
            $table->date('started_on')->nullable();
            $table->date('ended_on')->nullable();
            $table->unsignedSmallInteger('shifted_days')->nullable();
            $table->foreignId('previous_status_id')->nullable()->constrained('project_statuses')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_holds');
    }
};
