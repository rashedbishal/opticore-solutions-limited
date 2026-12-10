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
     * Stage 1 of evaluation (PERF-01, PERF-02): departments are compared.
     * HR gives the mark (PERF-07); a Super Admin settles ties (PERF-13).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('department_scores')) {
            return;
        }

        Schema::connection('admin')->create('department_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->string('period', 7);
            $table->decimal('score', 4, 2);
            $table->unsignedSmallInteger('tie_order')->nullable(); // 1 comes first among equal scores
            $table->string('note')->nullable();
            $table->string('scored_by_name')->nullable();
            $table->timestamps();

            $table->unique(['department_id', 'period']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('department_scores');
    }
};
