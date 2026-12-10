<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A frozen copy of a work template each time a Super Admin publishes it,
     * and which copy a sub-project was made from.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_template_versions')) {
            return;
        }

        Schema::create('project_template_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_template_id')->constrained('project_templates')->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->jsonb('snapshot');
            $table->string('published_by_name');
            $table->timestamps();

            $table->unique(['project_template_id', 'version']);
        });

        Schema::table('sub_projects', function (Blueprint $table) {
            $table->unsignedBigInteger('template_id')->nullable();
            $table->unsignedInteger('template_version')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('sub_projects', function (Blueprint $table) {
            $table->dropColumn(['template_id', 'template_version']);
        });
        Schema::dropIfExists('project_template_versions');
    }
};
