<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The orderable service catalogue (Tier 0 CAT-01): new tables linked to
     * `categories`, which stays the marketing / SEO record. Two levels only
     * (CAT-03): category, then service; variations are options in the form.
     * Staff edit the draft fields; publishing freezes them into a numbered
     * form version that submitted orders keep (CAT-06).
     */
    public function up(): void
    {
        Schema::create('services', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('category_id')->constrained('categories')->cascadeOnDelete();
            $table->string('name');
            $table->string('slug');
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['category_id', 'slug']);
        });

        Schema::create('service_fields', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('service_id')->constrained('services')->cascadeOnDelete();
            $table->string('key', 64);
            $table->string('label');
            $table->string('type', 16); // text | number | choice | file | date
            $table->boolean('required')->default(false);
            $table->text('help_text')->nullable();
            $table->jsonb('options')->nullable(); // choice: [{value,label,preview_url?}]
            $table->jsonb('config')->nullable(); // min, max, max_length, multiple
            $table->string('show_if_field', 64)->nullable(); // one condition per question (CAT-08)
            $table->string('show_if_equals')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();

            $table->unique(['service_id', 'key']);
        });

        Schema::create('service_form_versions', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('service_id')->constrained('services')->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->jsonb('schema');
            $table->string('published_by_name')->nullable();
            $table->timestamp('published_at');
            $table->timestamps();

            $table->unique(['service_id', 'version']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_form_versions');
        Schema::dropIfExists('service_fields');
        Schema::dropIfExists('services');
    }
};
