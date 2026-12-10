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
     * Who was in each call, for group calls (INT-04).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('staff_call_participants')) {
            return;
        }

        Schema::connection('admin')->create('staff_call_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_call_id')->constrained('staff_calls')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->timestamp('joined_at')->nullable();
            $table->timestamp('left_at')->nullable();
            $table->timestamps();

            $table->unique(['staff_call_id', 'employee_id']);
        });

        // Calls made before this: two people each.
        foreach (DB::connection('admin')->table('staff_calls')->get() as $call) {
            foreach ([[$call->caller_employee_id, $call->created_at], [$call->callee_employee_id, $call->answered_at]] as [$employeeId, $joinedAt]) {
                DB::connection('admin')->table('staff_call_participants')->insert([
                    'staff_call_id' => $call->id, 'employee_id' => $employeeId, 'joined_at' => $joinedAt, 'left_at' => $call->ended_at,
                    'created_at' => $call->created_at, 'updated_at' => $call->created_at,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('staff_call_participants');
    }
};
