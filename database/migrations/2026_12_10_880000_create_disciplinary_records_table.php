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
     * Warnings and disciplinary steps (HR-24). Never deleted: a mistake is
     * withdrawn, with the reason.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('disciplinary_records')) {
            return;
        }

        Schema::connection('admin')->create('disciplinary_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('kind', 20);
            $table->string('subject', 200);
            $table->text('details');
            $table->date('issued_on');
            $table->string('issued_by_name');
            $table->timestamp('seen_at')->nullable();
            $table->string('employee_response', 2000)->nullable();
            $table->timestamp('withdrawn_at')->nullable();
            $table->string('withdrawn_reason', 500)->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'issued_on']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('disciplinary_records');
    }
};
