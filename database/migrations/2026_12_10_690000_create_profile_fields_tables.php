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
     * Extra employee profile fields that HR and Super Admins define (HR-03).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('profile_fields')) {
            return;
        }

        Schema::connection('admin')->create('profile_fields', function (Blueprint $table) {
            $table->id();
            $table->string('label');
            $table->timestamps();
        });

        Schema::connection('admin')->create('profile_field_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('profile_field_id')->constrained('profile_fields')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->text('value'); // encrypted: HR may keep anything here
            $table->timestamps();

            $table->unique(['profile_field_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('profile_field_values');
        Schema::connection('admin')->dropIfExists('profile_fields');
    }
};
