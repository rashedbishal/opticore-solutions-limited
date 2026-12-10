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
     * Company structure and employee records, in the admin database next to the
     * staff accounts they belong to (Tier 0 D1, so salaries never sit in the
     * client database). Decisions encoded in the shape:
     * - departments are all on one level, each with exactly one Team Leader (ORG-11, ORG-13, ORG-14);
     * - "Manager" is only a designation, a Team Leader is an appointment (ORG-07, ORG-11);
     * - an employee has one direct manager and optionally more (ORG-15);
     * - every staff account except the mother admin and Super Admins has an employee record (ORG-04),
     *   so `admin_id` is unique but an admin may have none;
     * - employee ids are typed by HR (ORG-19 B); NID and birth date are encrypted (SEC-12 A).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('employees')) {
            return;
        }

        Schema::connection('admin')->create('designations', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::connection('admin')->create('employment_types', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::connection('admin')->create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->boolean('is_active')->default(true);
            $table->unsignedBigInteger('team_leader_employee_id')->nullable()->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::connection('admin')->create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->unique()->constrained('admins')->cascadeOnDelete();
            $table->string('employee_code', 32)->unique();
            $table->string('full_name');
            $table->string('personal_email')->nullable();
            $table->string('phone', 32)->nullable();
            $table->text('present_address')->nullable();
            $table->text('permanent_address')->nullable();
            $table->text('date_of_birth')->nullable(); // encrypted
            $table->text('nid')->nullable(); // encrypted, optional (HR-04 B)
            $table->string('blood_group', 4)->nullable();
            $table->string('emergency_contact_name')->nullable();
            $table->string('emergency_contact_phone', 32)->nullable();
            $table->string('photo_path')->nullable();
            $table->foreignId('department_id')->constrained('departments');
            $table->foreignId('designation_id')->constrained('designations');
            $table->foreignId('employment_type_id')->constrained('employment_types');
            $table->foreignId('reports_to_employee_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->date('joined_on');
            $table->date('probation_ends_on')->nullable();
            $table->string('status', 16)->default('active'); // active | offboarding | former
            $table->timestamps();
            $table->softDeletes();

            $table->index(['department_id', 'status']);
        });

        Schema::connection('admin')->create('employee_secondary_managers', function (Blueprint $table) {
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('manager_employee_id')->constrained('employees')->cascadeOnDelete();
            $table->primary(['employee_id', 'manager_employee_id']);
        });

        Schema::connection('admin')->table('departments', function (Blueprint $table) {
            $table->foreign('team_leader_employee_id')->references('id')->on('employees')->nullOnDelete();
        });

        $now = now();
        DB::connection('admin')->table('employment_types')->insert(
            array_map(fn (string $name): array => ['name' => $name, 'created_at' => $now, 'updated_at' => $now], ['Full-time', 'Part-time', 'Intern', 'Contract', 'Probation']),
        );
    }

    public function down(): void
    {
        Schema::connection('admin')->table('departments', function (Blueprint $table) {
            $table->dropForeign(['team_leader_employee_id']);
        });

        Schema::connection('admin')->dropIfExists('employee_secondary_managers');
        Schema::connection('admin')->dropIfExists('employees');
        Schema::connection('admin')->dropIfExists('departments');
        Schema::connection('admin')->dropIfExists('employment_types');
        Schema::connection('admin')->dropIfExists('designations');
    }
};
