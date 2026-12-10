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
     * Internal staff chat (INT-01 to INT-03). Messages are never edited or
     * deleted; Super Admins may read every room.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('staff_chat_rooms')) {
            return;
        }

        Schema::connection('admin')->create('staff_chat_rooms', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable(); // null for a one-to-one chat
            $table->boolean('is_group')->default(false);
            $table->unsignedBigInteger('created_by_employee_id');
            $table->timestamp('last_message_at')->nullable();
            $table->timestamps();
        });

        Schema::connection('admin')->create('staff_chat_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_chat_room_id')->constrained('staff_chat_rooms')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->unsignedBigInteger('last_read_message_id')->default(0);
            $table->timestamps();

            $table->unique(['staff_chat_room_id', 'employee_id']);
        });

        Schema::connection('admin')->create('staff_chat_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_chat_room_id')->constrained('staff_chat_rooms')->cascadeOnDelete();
            $table->unsignedBigInteger('employee_id');
            $table->string('sender_name');
            $table->text('body');
            $table->timestamps();

            $table->index(['staff_chat_room_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('staff_chat_messages');
        Schema::connection('admin')->dropIfExists('staff_chat_members');
        Schema::connection('admin')->dropIfExists('staff_chat_rooms');
    }
};
