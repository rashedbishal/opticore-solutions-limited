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
     * The admins table got two columns for the same thing: `suspended_reason` (the Emergency page) and
     * `suspension_reason` (the Employees page and companies). One is kept, `suspension_reason`: a reason held in the old
     * column is copied over (never over a reason already in the new one), then the old column is dropped.
     */
    public function up(): void
    {
        $schema = Schema::connection('admin');

        if (! $schema->hasColumn('admins', 'suspended_reason')) {
            return;
        }

        if (! $schema->hasColumn('admins', 'suspension_reason')) {
            $schema->table('admins', fn (Blueprint $table) => $table->string('suspension_reason', 500)->nullable());
        }

        DB::connection('admin')->table('admins')->whereNull('suspension_reason')->whereNotNull('suspended_reason')
            ->update(['suspension_reason' => DB::raw('suspended_reason')]);

        $schema->table('admins', fn (Blueprint $table) => $table->dropColumn('suspended_reason'));
    }

    public function down(): void
    {
        $schema = Schema::connection('admin');

        if (! $schema->hasColumn('admins', 'suspended_reason')) {
            $schema->table('admins', fn (Blueprint $table) => $table->string('suspended_reason')->nullable());
        }
    }
};
