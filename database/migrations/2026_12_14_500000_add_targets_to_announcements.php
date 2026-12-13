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
     * Announcements can go to several departments, named people, or every Team
     * Leader: the chosen department or employee ids are kept with the post.
     */
    public function up(): void
    {
        if (! Schema::connection('admin')->hasColumn('announcements', 'target_ids')) {
            Schema::connection('admin')->table('announcements', function (Blueprint $table) {
                $table->json('target_ids')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::connection('admin')->hasColumn('announcements', 'target_ids')) {
            Schema::connection('admin')->table('announcements', fn (Blueprint $table) => $table->dropColumn('target_ids'));
        }
    }
};
