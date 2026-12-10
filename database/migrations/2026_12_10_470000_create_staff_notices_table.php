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
     * In-app copy of the workflow emails sent to staff, and each person's
     * choice of instant email or one daily summary (NOT-05).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('staff_notices')) {
            return;
        }

        Schema::connection('admin')->create('staff_notices', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('admin_id');
            $table->string('title');
            $table->text('body')->nullable();
            $table->string('url', 500)->nullable();
            $table->boolean('held_for_digest')->default(false);
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['admin_id', 'read_at']);
        });

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->boolean('email_digest')->default(false);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('staff_notices');
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('email_digest');
        });
    }
};
