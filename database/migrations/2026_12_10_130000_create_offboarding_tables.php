<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The connection name for the migration.
     *
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Leaving the company (Tier 2 HR-16 to HR-20): one workflow for resignation
     * and termination, a notice period per employment type, an admin-set
     * checklist, and a login that is switched off the moment the employee is
     * marked as left.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('offboardings')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->timestamp('disabled_at')->nullable()->after('remember_token');
        });

        Schema::connection('admin')->table('employment_types', function (Blueprint $table) {
            $table->unsignedSmallInteger('notice_period_days')->default(30)->after('name');
        });

        Schema::connection('admin')->create('offboarding_templates', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::connection('admin')->create('offboardings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('type', 16); // resignation | termination | contract_end | other
            $table->text('reason')->nullable();
            $table->date('notice_given_on');
            $table->date('last_working_day');
            $table->string('status', 16)->default('open'); // open | completed | cancelled
            $table->unsignedBigInteger('started_by_admin_id')->nullable();
            $table->string('started_by_name')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->text('closing_note')->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'status']);
        });

        Schema::connection('admin')->create('offboarding_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offboarding_id')->constrained('offboardings')->cascadeOnDelete();
            $table->string('title');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamp('done_at')->nullable();
            $table->string('done_by_name')->nullable();
            $table->string('note')->nullable();
            $table->timestamps();
        });

        $now = now();
        $titles = [
            'Return the laptop, ID card, keys and any other company items',
            'Hand over current work and files to the Team Leader',
            'Remove access to company tools and accounts',
            'Final salary and leave calculated by HR',
            'Exit conversation held',
        ];
        DB::connection('admin')->table('offboarding_templates')->insert(
            array_map(fn (string $title, int $i): array => ['title' => $title, 'sort_order' => $i + 1, 'created_at' => $now, 'updated_at' => $now], $titles, array_keys($titles)),
        );
        foreach (['Intern' => 7, 'Probation' => 7, 'Part-time' => 30, 'Contract' => 30, 'Full-time' => 30] as $name => $days) {
            DB::connection('admin')->table('employment_types')->where('name', $name)->update(['notice_period_days' => $days]);
        }
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('offboarding_items');
        Schema::connection('admin')->dropIfExists('offboardings');
        Schema::connection('admin')->dropIfExists('offboarding_templates');

        Schema::connection('admin')->table('employment_types', function (Blueprint $table) {
            $table->dropColumn('notice_period_days');
        });

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('disabled_at');
        });
    }
};
