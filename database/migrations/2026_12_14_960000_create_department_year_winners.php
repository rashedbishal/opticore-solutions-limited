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
     * HR's pick of one winner per department at year end, kept for good. A new
     * year starts fresh; earlier years stay on record.
     */
    public function up(): void
    {
        if (! Schema::connection('admin')->hasTable('department_year_winners')) {
            Schema::connection('admin')->create('department_year_winners', function (Blueprint $table) {
                $table->id();
                $table->unsignedSmallInteger('year');
                $table->unsignedBigInteger('department_id');
                $table->unsignedBigInteger('employee_id');
                $table->string('note', 500)->nullable();
                $table->string('chosen_by_name');
                $table->timestamps();

                $table->unique(['year', 'department_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('department_year_winners');
    }
};
