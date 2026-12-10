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
     * The company holiday calendar (ATT-28, ATT-29). Meal Management reads it;
     * optional holidays are chosen by an admin and do not close the office.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('company_holidays')) {
            return;
        }

        Schema::connection('admin')->create('company_holidays', function (Blueprint $table) {
            $table->id();
            $table->date('holiday_on')->unique();
            $table->string('name');
            $table->boolean('is_optional')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('company_holidays');
    }
};
