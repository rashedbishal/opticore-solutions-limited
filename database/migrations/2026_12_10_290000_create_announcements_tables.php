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
     * Announcements to staff (SA-11, SA-12): in the portal and by email, with
     * optional read tracking. Super Admins write to anyone, HR to everyone,
     * and a Team Leader to their own department.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('announcements')) {
            return;
        }

        Schema::connection('admin')->create('announcements', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->string('audience', 12); // all | department
            $table->unsignedBigInteger('department_id')->nullable();
            $table->boolean('track_reads')->default(false);
            $table->unsignedBigInteger('sender_admin_id')->nullable();
            $table->string('sender_name');
            $table->unsignedSmallInteger('recipient_count')->default(0);
            $table->timestamps();
        });

        Schema::connection('admin')->create('announcement_reads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('announcement_id')->constrained('announcements')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->timestamp('read_at');

            $table->unique(['announcement_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('announcement_reads');
        Schema::connection('admin')->dropIfExists('announcements');
    }
};
