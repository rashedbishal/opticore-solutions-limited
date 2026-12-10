<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Meetings (NOT-08, NOT-09, NOT-11, NOT-13). On the main database because
     * they can belong to a project and include clients; staff are plain ids.
     */
    public function up(): void
    {
        if (Schema::hasTable('meetings')) {
            return;
        }

        Schema::create('meetings', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('title');
            $table->text('agenda')->nullable();
            $table->timestamp('starts_at');
            $table->unsignedSmallInteger('duration_minutes')->default(30);
            $table->string('location')->nullable();
            $table->string('link', 500)->nullable();
            $table->unsignedBigInteger('organizer_employee_id');
            $table->string('organizer_name');
            $table->foreignUlid('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->text('minutes')->nullable();
            $table->string('status', 10)->default('scheduled'); // scheduled | cancelled
            $table->timestamp('reminded_at')->nullable();
            $table->timestamps();

            $table->index('starts_at');
        });

        Schema::create('meeting_attendees', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('meeting_id')->constrained('meetings')->cascadeOnDelete();
            $table->unsignedBigInteger('employee_id')->nullable();
            $table->foreignId('user_id')->nullable()->constrained('users')->cascadeOnDelete(); // a client
            $table->string('response', 8)->default('pending'); // pending | yes | no
            $table->timestamps();

            $table->unique(['meeting_id', 'employee_id']);
            $table->unique(['meeting_id', 'user_id']);
        });

        Schema::create('meeting_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('meeting_id')->constrained('meetings')->cascadeOnDelete();
            $table->string('title');
            $table->unsignedBigInteger('assignee_employee_id')->nullable();
            $table->date('due_on')->nullable();
            $table->foreignUlid('project_task_id')->nullable()->constrained('project_tasks')->nullOnDelete();
            $table->timestamp('done_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('meeting_actions');
        Schema::dropIfExists('meeting_attendees');
        Schema::dropIfExists('meetings');
    }
};
