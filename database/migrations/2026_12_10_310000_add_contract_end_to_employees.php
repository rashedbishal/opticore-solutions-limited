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
     * Contract end date, for the 60/30/15-day renewal reminders (HR-11).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employees', 'contract_ends_on')) {
            return;
        }

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->date('contract_ends_on')->nullable();
        });

        Schema::connection('admin')->create('hr_reminder_log', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 24);
            $table->unsignedBigInteger('employee_id');
            $table->date('due_on'); // the date the reminder is about
            $table->timestamp('sent_at');

            $table->unique(['kind', 'employee_id', 'due_on']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('hr_reminder_log');
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn('contract_ends_on');
        });
    }
};
