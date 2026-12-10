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
     * Monthly performance evaluation (M10). Criteria and weights are set per
     * department (PERF-04); the Team Leader scores, a Super Admin scores Team
     * Leaders (PERF-08); HR publishes, and an employee sees only their own
     * result (PERF-10) and may appeal once per cycle (PERF-11).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('evaluations')) {
            return;
        }

        Schema::connection('admin')->create('evaluation_criteria', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('department_id')->nullable(); // null = every department
            $table->string('name');
            $table->unsignedSmallInteger('weight')->default(1);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::connection('admin')->create('evaluations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('period', 7); // 2026-12
            $table->unsignedBigInteger('evaluator_admin_id')->nullable();
            $table->string('evaluator_name')->nullable();
            $table->string('status', 12)->default('draft'); // draft | submitted | published
            $table->decimal('total_score', 4, 2)->nullable(); // out of 10
            $table->text('comment')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'period']);
        });

        Schema::connection('admin')->create('evaluation_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('evaluation_id')->constrained('evaluations')->cascadeOnDelete();
            $table->unsignedBigInteger('criterion_id')->nullable();
            $table->string('criterion_name');
            $table->unsignedSmallInteger('weight');
            $table->decimal('score', 3, 1); // 0 to 10
            $table->timestamps();
        });

        Schema::connection('admin')->create('evaluation_appeals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('evaluation_id')->unique()->constrained('evaluations')->cascadeOnDelete();
            $table->text('reason');
            $table->string('status', 10)->default('open'); // open | resolved
            $table->text('response')->nullable();
            $table->string('resolved_by_name')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('evaluation_appeals');
        Schema::connection('admin')->dropIfExists('evaluation_scores');
        Schema::connection('admin')->dropIfExists('evaluations');
        Schema::connection('admin')->dropIfExists('evaluation_criteria');
    }
};
