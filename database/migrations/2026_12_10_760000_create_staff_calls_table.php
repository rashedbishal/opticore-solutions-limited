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
     * Call history between staff (INT-04). Nothing is recorded.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('staff_calls')) {
            return;
        }

        Schema::connection('admin')->create('staff_calls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('caller_employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('callee_employee_id')->constrained('employees')->cascadeOnDelete();
            $table->boolean('video')->default(false);
            $table->timestamp('answered_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();

            $table->index(['callee_employee_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('staff_calls');
    }
};
