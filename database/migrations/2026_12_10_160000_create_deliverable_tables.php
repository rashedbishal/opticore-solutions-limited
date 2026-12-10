<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Deliverable files (PRJ-10, PRJ-16, PRJ-17): each upload is a new version,
     * the Team Leader reviews it internally, and only a released version is
     * seen by the client, who approves it or asks for changes.
     */
    public function up(): void
    {
        if (Schema::hasTable('deliverables')) {
            return;
        }

        Schema::create('deliverables', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignUlid('sub_project_id')->nullable()->constrained('sub_projects')->nullOnDelete();
            $table->string('name');
            $table->timestamps();
        });

        Schema::create('deliverable_versions', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('deliverable_id')->constrained('deliverables')->cascadeOnDelete();
            $table->unsignedSmallInteger('version');
            $table->string('file_path');
            $table->string('original_name');
            $table->unsignedBigInteger('size');
            $table->unsignedBigInteger('uploaded_by_admin_id')->nullable();
            $table->string('uploaded_by_name')->nullable();
            $table->string('review', 12)->default('pending'); // pending | approved | rejected (internal)
            $table->string('reviewed_by_name')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('review_note')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->string('client_decision', 20)->nullable(); // approved | changes_requested
            $table->text('client_note')->nullable();
            $table->timestamp('client_decided_at')->nullable();
            $table->unsignedBigInteger('client_decided_by_user_id')->nullable();
            $table->timestamps();

            $table->unique(['deliverable_id', 'version']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('deliverable_versions');
        Schema::dropIfExists('deliverables');
    }
};
