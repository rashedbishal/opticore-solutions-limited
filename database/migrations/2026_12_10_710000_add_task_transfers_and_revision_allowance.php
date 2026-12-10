<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Moving a task to another department needs both Team Leaders (TPL-10), and
     * an admin decides whether revisions beyond the included number are paid
     * (QUO-26).
     */
    public function up(): void
    {
        if (Schema::hasTable('task_transfers')) {
            return;
        }

        Schema::create('task_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_task_id')->constrained('project_tasks')->cascadeOnDelete();
            $table->unsignedBigInteger('to_department_id');
            $table->string('reason', 500);
            $table->string('requested_by_name');
            $table->string('status', 10)->default('pending'); // pending | accepted | refused
            $table->string('decided_by_name')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });

        Schema::table('deliverables', function (Blueprint $table) {
            $table->unsignedSmallInteger('included_revisions')->default(2);
            $table->string('extra_revisions', 8)->nullable(); // free | paid, once an admin decides
        });
    }

    public function down(): void
    {
        Schema::table('deliverables', function (Blueprint $table) {
            $table->dropColumn(['included_revisions', 'extra_revisions']);
        });
        Schema::dropIfExists('task_transfers');
    }
};
