<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The "Opticore Solutions Limited" staff app (an app around /admin and /staff):
 * the phones that get alerts, and the Firebase key those alerts are sent with.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Admins live in a separate database, so admin_id has no foreign key.
        Schema::create('staff_app_devices', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->unsignedBigInteger('admin_id')->index();
            // The phone's Firebase registration token; a phone signing in as someone else takes it over.
            $table->string('token', 1024)->unique();
            $table->string('platform', 10);
            $table->string('device_name', 100)->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::table('lead_settings', function (Blueprint $table) {
            // Encrypted service-account key of the staff app's own Firebase project.
            $table->text('staff_app_firebase_service_account')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('lead_settings', function (Blueprint $table) {
            $table->dropColumn('staff_app_firebase_service_account');
        });
        Schema::dropIfExists('staff_app_devices');
    }
};
