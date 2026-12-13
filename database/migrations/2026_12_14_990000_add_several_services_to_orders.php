<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Several services in one order: extra drafts hang under the main draft,
     * and a sent request keeps the extra services as items.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('order_drafts', 'parent_draft_id')) {
            Schema::table('order_drafts', function (Blueprint $table) {
                $table->ulid('parent_draft_id')->nullable()->index();
            });
        }

        if (! Schema::hasTable('order_request_items')) {
            Schema::create('order_request_items', function (Blueprint $table) {
                $table->id();
                $table->foreignUlid('order_request_id')->constrained('order_requests')->cascadeOnDelete();
                $table->foreignUlid('service_id')->constrained('services')->cascadeOnDelete();
                $table->foreignUlid('service_form_version_id')->constrained('service_form_versions')->cascadeOnDelete();
                $table->jsonb('answers');
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_request_items');

        if (Schema::hasColumn('order_drafts', 'parent_draft_id')) {
            Schema::table('order_drafts', fn (Blueprint $table) => $table->dropColumn('parent_draft_id'));
        }
    }
};
