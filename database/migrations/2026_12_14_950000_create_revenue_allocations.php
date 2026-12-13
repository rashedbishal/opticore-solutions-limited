<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * How an order's value is shared between the sub-projects of its project.
     * Every change is a new version with a reason; old versions stay.
     */
    public function up(): void
    {
        if (! Schema::hasTable('revenue_allocations')) {
            Schema::create('revenue_allocations', function (Blueprint $table) {
                $table->id();
                $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
                $table->unsignedInteger('version');
                $table->string('reason', 500)->nullable();
                $table->string('created_by_name');
                $table->timestamps();

                $table->unique(['project_id', 'version']);
            });
        }

        if (! Schema::hasTable('revenue_allocation_lines')) {
            Schema::create('revenue_allocation_lines', function (Blueprint $table) {
                $table->id();
                $table->foreignId('revenue_allocation_id')->constrained('revenue_allocations')->cascadeOnDelete();
                $table->foreignUlid('sub_project_id')->constrained('sub_projects')->cascadeOnDelete();
                $table->string('mode', 8); // percent | amount
                $table->decimal('value', 14, 4);
                $table->decimal('amount', 14, 2);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('revenue_allocation_lines');
        Schema::dropIfExists('revenue_allocations');
    }
};
