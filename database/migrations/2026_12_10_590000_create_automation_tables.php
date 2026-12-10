<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Automation rules from a fixed catalogue (AI-10). A Super Admin approves
     * each before it runs (AI-11); rules can be paused one by one or all at
     * once (AI-12).
     */
    public function up(): void
    {
        if (Schema::hasTable('automation_rules')) {
            return;
        }

        Schema::create('automation_rules', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('trigger', 32);
            $table->unsignedInteger('threshold')->default(0); // days, hours or points, per trigger
            $table->string('notify', 40); // super_admins | permission:<key>
            $table->string('status', 8)->default('draft'); // draft | active | paused
            $table->string('created_by_name')->nullable();
            $table->string('approved_by_name')->nullable();
            $table->timestamps();
        });

        Schema::create('automation_log', function (Blueprint $table) {
            $table->id();
            $table->foreignId('automation_rule_id')->constrained('automation_rules')->cascadeOnDelete();
            $table->string('subject_id', 40);
            $table->string('summary');
            $table->timestamp('ran_at');

            $table->unique(['automation_rule_id', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('automation_log');
        Schema::dropIfExists('automation_rules');
    }
};
