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
     * Letter templates with placeholders (HR-06); name, NID and bank changes
     * that HR must approve, and the employee's own photo and signature image
     * (HR-02, HR-07).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('document_templates')) {
            return;
        }

        Schema::connection('admin')->create('document_templates', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->timestamps();
        });

        Schema::connection('admin')->create('profile_change_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->text('changes'); // encrypted: can hold an NID or account number
            $table->string('status', 10)->default('pending'); // pending | approved | rejected
            $table->string('decided_by_name')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });

        // `photo_path` is already on the employees table; only the signature is new.
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->string('signature_path')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn('signature_path');
        });
        Schema::connection('admin')->dropIfExists('profile_change_requests');
        Schema::connection('admin')->dropIfExists('document_templates');
    }
};
