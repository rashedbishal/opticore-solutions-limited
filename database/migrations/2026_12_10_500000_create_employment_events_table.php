<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * A dated timeline of an employee's position and department (HR-15). Salary
     * history already lives in `salaries`.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('employment_events')) {
            return;
        }

        Schema::connection('admin')->create('employment_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('happened_on');
            $table->string('what', 24); // joined | department | designation | type | status
            $table->string('detail');
            $table->timestamps();

            $table->index(['employee_id', 'happened_on']);
        });

        // Everyone already here gets their joining date as the first line.
        $now = now();

        DB::connection('admin')->table('employees')->orderBy('id')->get(['id', 'joined_on'])->each(
            fn ($e) => DB::connection('admin')->table('employment_events')->insert(['employee_id' => $e->id, 'happened_on' => $e->joined_on, 'what' => 'joined', 'detail' => 'Joined', 'created_at' => $now, 'updated_at' => $now]),
        );
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('employment_events');
    }
};
