<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One room per project with threads per sub-project (COM-13), a separate
     * internal tab clients never see (COM-14), members added by hand (COM-15),
     * no editing or deleting (COM-17). Also the "delivered" stamp (PRJ-15).
     */
    public function up(): void
    {
        if (Schema::hasTable('project_room_members')) {
            return;
        }

        Schema::create('project_room_members', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->unsignedBigInteger('employee_id')->nullable();
            $table->foreignId('user_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['project_id', 'employee_id']);
            $table->unique(['project_id', 'user_id']);
        });

        Schema::create('project_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignUlid('sub_project_id')->nullable()->constrained('sub_projects')->nullOnDelete();
            $table->boolean('from_client')->default(false);
            $table->string('sender_name');
            $table->text('body');
            $table->boolean('internal')->default(false);
            $table->string('attachment_path')->nullable();
            $table->string('attachment_name')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'internal', 'id']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->timestamp('delivered_at')->nullable();
            $table->string('delivered_by_name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('projects', fn (Blueprint $table) => $table->dropColumn(['delivered_at', 'delivered_by_name']));
        Schema::dropIfExists('project_messages');
        Schema::dropIfExists('project_room_members');
    }
};
