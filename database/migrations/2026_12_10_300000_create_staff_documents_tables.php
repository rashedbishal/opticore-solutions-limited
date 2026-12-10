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
     * Documents HR keeps for an employee (HR-09, HR-22: any kind, HR uploads)
     * and company policies each employee must acknowledge (HR-10).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('employee_documents')) {
            return;
        }

        Schema::connection('admin')->create('employee_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('title');
            $table->string('file_path');
            $table->string('original_name');
            $table->unsignedBigInteger('size');
            $table->string('uploaded_by_name')->nullable();
            $table->timestamps();
        });

        Schema::connection('admin')->create('policies', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->boolean('is_active')->default(true);
            $table->string('published_by_name')->nullable();
            $table->timestamps();
        });

        Schema::connection('admin')->create('policy_acknowledgements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('policy_id')->constrained('policies')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->timestamp('acknowledged_at');

            $table->unique(['policy_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('policy_acknowledgements');
        Schema::connection('admin')->dropIfExists('policies');
        Schema::connection('admin')->dropIfExists('employee_documents');
    }
};
