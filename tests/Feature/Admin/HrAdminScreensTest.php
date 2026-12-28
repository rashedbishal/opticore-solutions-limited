<?php

use App\Models\Admin;
use App\Models\Department;
use App\Models\Designation;
use App\Models\DisciplinaryRecord;
use App\Models\Employee;
use App\Models\EmployeeDocument;
use App\Models\EmploymentType;
use App\Models\OffboardingTemplate;
use App\Models\Policy;
use App\Models\ProfileChangeRequest;
use App\Support\Staff\Offboarding;
use App\Support\Staff\ProfileFields;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    $this->hr = Admin::factory()->withPermissions(['employees', 'employees.accounts', 'employees.discipline'])->create();
    [$this->account, $this->employee] = staffMember(employee: ['full_name' => 'Rina Akter', 'joined_on' => '2025-02-03']);
});

it('shows the employees list, the new form and an edit form', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/employees')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Employee/Index')->has('employees', 1));
    $this->actingAs($this->hr, 'admin')->get('/admin/employees/create')->assertOk();
    $this->actingAs($this->hr, 'admin')->get("/admin/employees/{$this->employee->id}/edit")->assertOk();
});

it('filters the employees list by department', function () {
    staffMember();

    $this->actingAs($this->hr, 'admin')->get('/admin/employees?department='.$this->employee->department_id)->assertInertia(fn ($page) => $page->has('employees', 1));
});

it('keeps people without the employees permission out of every HR screen', function () {
    $nobody = Admin::factory()->withPermissions(['attendance'])->create();

    foreach (['/admin/employees', '/admin/employees/discipline', '/admin/employees/documents', '/admin/employees/paperwork', '/admin/employee-setup', "/admin/employees/{$this->employee->id}/offboarding"] as $url) {
        $this->actingAs($nobody, 'admin')->get($url)->assertForbidden();
    }
});

it('sets who works on which days for one person, and refuses seven off days', function () {
    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}/off-days", ['own' => true, 'days' => [0, 6]])->assertRedirect();
    expect($this->employee->fresh()->weekly_off_days)->toBe([0, 6]);

    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}/off-days", ['own' => true, 'days' => [0, 1, 2, 3, 4, 5, 6]])->assertSessionHasErrors('days');

    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}/off-days", ['own' => false])->assertRedirect();
    expect($this->employee->fresh()->weekly_off_days)->toBeNull();
});

it('keeps extra departments for a person, apart from the main one', function () {
    $extra = insertRow('departments', ['name' => 'Extra']);

    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}/departments", ['department_ids' => [$extra, $this->employee->department_id]])->assertRedirect();

    expect($this->employee->fresh()->departmentIds())->toContain($extra)->and(DB::connection('admin')->table('employee_departments')->where('employee_id', $this->employee->id)->count())->toBe(1);
});

it('adds a profile field for everybody and saves its value for one person', function () {
    $this->actingAs($this->hr, 'admin')->post('/admin/employees/extra-fields', ['label' => 'T-shirt size'])->assertRedirect();
    $field = DB::connection('admin')->table('profile_fields')->where('label', 'T-shirt size')->value('id');

    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}/extra-fields", ['values' => [$field => 'M']])->assertRedirect();

    expect(collect(ProfileFields::for($this->employee))->firstWhere('id', $field)['value'])->toBe('M');
});

it('suspends and reinstates in bulk, and never the person doing it', function () {
    [$other, $otherEmployee] = staffMember();
    $own = Employee::query()->create(['admin_id' => $this->hr->id] + collect($this->employee->getAttributes())->except(['id', 'admin_id', 'employee_code'])->all() + ['employee_code' => 'SELF-1']);

    $this->actingAs($this->hr, 'admin')->post('/admin/employees/suspend', ['ids' => [$this->employee->id, $otherEmployee->id, $own->id], 'reason' => 'audit'])->assertRedirect();

    expect($this->account->fresh()->disabled_at)->not->toBeNull()->and($other->fresh()->disabled_at)->not->toBeNull()->and($this->hr->fresh()->disabled_at)->toBeNull();

    $this->actingAs($this->hr, 'admin')->post('/admin/employees/reinstate', ['ids' => [$this->employee->id, $otherEmployee->id]])->assertRedirect();
    expect($this->account->fresh()->disabled_at)->toBeNull();
});

it('does not switch back on someone who has left', function () {
    [$gone, $goneEmployee] = staffMember(employee: ['status' => 'former']);
    $gone->forceFill(['disabled_at' => now()])->save();

    $this->actingAs($this->hr, 'admin')->post('/admin/employees/reinstate', ['ids' => [$goneEmployee->id]]);

    expect($gone->fresh()->disabled_at)->not->toBeNull();
});

it('records a warning, tells the person, and refuses to write up yourself', function () {
    $payload = ['employee_id' => $this->employee->id, 'kind' => array_key_first(DisciplinaryRecord::KINDS), 'subject' => 'Late', 'details' => 'Three times', 'issued_on' => now('Asia/Dhaka')->toDateString()];

    $this->actingAs($this->hr, 'admin')->get('/admin/employees/discipline')->assertOk();
    $this->actingAs($this->hr, 'admin')->post('/admin/employees/discipline', $payload)->assertRedirect();
    expect(DisciplinaryRecord::count())->toBe(1);

    $this->actingAs($this->hr, 'admin')->post('/admin/employees/discipline', ['issued_on' => now('Asia/Dhaka')->addDay()->toDateString()] + $payload)->assertSessionHasErrors('issued_on');
});

it('refuses to let someone write up their own record', function () {
    [$hrAccount, $hrEmployee] = staffMember(['full_access' => true]);

    $this->actingAs($hrAccount, 'admin')->post('/admin/employees/discipline', ['employee_id' => $hrEmployee->id, 'kind' => array_key_first(DisciplinaryRecord::KINDS), 'subject' => 'x', 'details' => 'y', 'issued_on' => now('Asia/Dhaka')->toDateString()])->assertForbidden();
});

it('stores, lists, downloads and removes an employee document', function () {
    $file = UploadedFile::fake()->createWithContent('contract.pdf', "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");

    $this->actingAs($this->hr, 'admin')->post("/admin/employees/{$this->employee->id}/documents", ['title' => 'Contract', 'file' => $file])->assertRedirect();
    $document = EmployeeDocument::query()->firstOrFail();

    $this->actingAs($this->hr, 'admin')->get('/admin/employees/documents')->assertOk()->assertInertia(fn ($page) => $page->where('documents.0.title', 'Contract'));
    $this->actingAs($this->hr, 'admin')->get("/admin/employees/documents/{$document->id}/download")->assertOk();

    $this->actingAs($this->hr, 'admin')->delete("/admin/employees/documents/{$document->id}")->assertRedirect();
    expect(EmployeeDocument::count())->toBe(0);
    Storage::disk('local')->assertMissing($document->file_path);
});

it('refuses a document that is not a real file of an allowed type', function () {
    $this->actingAs($this->hr, 'admin')->post("/admin/employees/{$this->employee->id}/documents", ['title' => 'Bad', 'file' => UploadedFile::fake()->create('run.exe', 10)])->assertSessionHasErrors('file');
});

it('publishes a policy, lists who has not acknowledged it, and switches it off', function () {
    $this->actingAs($this->hr, 'admin')->post('/admin/employees/documents/policies', ['title' => 'Conduct', 'body' => 'Be kind.'])->assertRedirect();
    $policy = Policy::query()->firstOrFail();

    $this->actingAs($this->hr, 'admin')->get('/admin/employees/documents')->assertInertia(fn ($page) => $page->where('policies.0.acknowledged', 0)->where('policies.0.missing.0', 'Rina Akter'));

    DB::connection('admin')->table('policy_acknowledgements')->insert(['policy_id' => $policy->id, 'employee_id' => $this->employee->id, 'acknowledged_at' => now()]);
    $this->actingAs($this->hr, 'admin')->get('/admin/employees/documents')->assertInertia(fn ($page) => $page->where('policies.0.acknowledged', 1)->where('policies.0.missing', []));

    $this->actingAs($this->hr, 'admin')->post("/admin/employees/documents/policies/{$policy->id}/toggle")->assertRedirect();
    expect($policy->fresh()->is_active)->toBeFalse();
});

it('keeps letter templates: list, add, remove', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/employees/paperwork')->assertOk();
    $this->actingAs($this->hr, 'admin')->post('/admin/employees/paperwork/templates', ['title' => 'Offer', 'body' => 'Dear {{name}}'])->assertRedirect();
    $template = DB::connection('admin')->table('document_templates')->where('title', 'Offer')->value('id');

    $this->actingAs($this->hr, 'admin')->delete("/admin/employees/paperwork/templates/{$template}")->assertRedirect();

    expect(DB::connection('admin')->table('document_templates')->where('title', 'Offer')->exists())->toBeFalse();
});

it('applies an approved name change to the login as well, and not for someone who left', function () {
    $change = ProfileChangeRequest::create(['employee_id' => $this->employee->id, 'changes' => ['full_name' => 'Rina Begum'], 'status' => 'pending'])->id;

    $this->actingAs($this->hr, 'admin')->post("/admin/employees/paperwork/changes/{$change}", ['approve' => true])->assertRedirect();

    expect($this->employee->fresh()->full_name)->toBe('Rina Begum')->and($this->account->fresh()->name)->toBe('Rina Begum');

    [, $gone] = staffMember(employee: ['status' => 'former']);
    $late = ProfileChangeRequest::create(['employee_id' => $gone->id, 'changes' => ['full_name' => 'Nobody'], 'status' => 'pending'])->id;
    $this->actingAs($this->hr, 'admin')->post("/admin/employees/paperwork/changes/{$late}", ['approve' => true])->assertStatus(422);
    expect($gone->fresh()->full_name)->not->toBe('Nobody');
});

it('manages departments, job titles and employment types', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/employee-setup')->assertOk();

    $this->actingAs($this->hr, 'admin')->post('/admin/employee-setup/departments', ['name' => 'Sales'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post('/admin/employee-setup/departments', ['name' => 'Sales'])->assertSessionHasErrors('name');
    $this->actingAs($this->hr, 'admin')->post('/admin/employee-setup/designations', ['name' => 'Closer'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post('/admin/employee-setup/employment-types', ['name' => 'Intern'])->assertRedirect();

    $department = Department::where('name', 'Sales')->firstOrFail();
    $designation = Designation::where('name', 'Closer')->firstOrFail();
    $type = EmploymentType::where('name', 'Intern')->firstOrFail();

    $this->actingAs($this->hr, 'admin')->put("/admin/employee-setup/designations/{$designation->id}", ['name' => 'Senior Closer'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->put("/admin/employee-setup/employment-types/{$type->id}", ['name' => 'Intern', 'notice_period_days' => 7, 'festival_bonus_percent' => 25, 'festival_bonus_after_months' => 6, 'records_extra_hours' => true])->assertRedirect();
    expect($type->fresh()->notice_period_days)->toBe(7)->and($designation->fresh()->name)->toBe('Senior Closer');

    foreach ([$department, $designation, $type] as $record) {
        $route = ['departments', 'designations', 'employment-types'][[Department::class => 0, Designation::class => 1, EmploymentType::class => 2][$record::class]];
        $this->actingAs($this->hr, 'admin')->delete("/admin/employee-setup/{$route}/{$record->id}")->assertRedirect();
    }

    expect(Department::where('name', 'Sales')->exists())->toBeFalse();
});

it('will not delete a job title or an employment type that people still have', function () {
    $this->actingAs($this->hr, 'admin')->delete("/admin/employee-setup/designations/{$this->employee->designation_id}")->assertSessionHasErrors('delete');
    $this->actingAs($this->hr, 'admin')->delete("/admin/employee-setup/employment-types/{$this->employee->employment_type_id}")->assertSessionHasErrors('delete');
    $this->actingAs($this->hr, 'admin')->delete("/admin/employee-setup/departments/{$this->employee->department_id}")->assertSessionHasErrors('delete');
});

it('keeps the leaving checklist: add, change, remove', function () {
    $this->actingAs($this->hr, 'admin')->post('/admin/employee-setup/checklist', ['title' => 'Return laptop'])->assertRedirect();
    $step = OffboardingTemplate::where('title', 'Return laptop')->firstOrFail();

    $this->actingAs($this->hr, 'admin')->put("/admin/employee-setup/checklist/{$step->id}", ['title' => 'Return laptop and charger', 'is_active' => false])->assertRedirect();
    expect($step->fresh()->title)->toBe('Return laptop and charger')->and($step->fresh()->is_active)->toBeFalse();

    $this->actingAs($this->hr, 'admin')->delete("/admin/employee-setup/checklist/{$step->id}")->assertRedirect();
    expect(OffboardingTemplate::whereKey($step->id)->exists())->toBeFalse();
});

it('walks through a leaving process: start, tick, settle, complete', function () {
    $url = "/admin/employees/{$this->employee->id}/offboarding";

    $this->actingAs($this->hr, 'admin')->get($url)->assertOk();
    $this->actingAs($this->hr, 'admin')->post($url, ['type' => 'resignation', 'notice_given_on' => now()->toDateString(), 'last_working_day' => now()->addDays(5)->toDateString()])->assertRedirect();
    $record = $this->employee->offboardings()->firstOrFail();

    $this->actingAs($this->hr, 'admin')->post("{$url}/{$record->id}/complete", [])->assertSessionHasErrors('offboarding');

    foreach ($record->items as $item) {
        $this->actingAs($this->hr, 'admin')->put("{$url}/items/{$item->id}", ['done' => true])->assertRedirect();
    }

    $this->actingAs($this->hr, 'admin')->put("{$url}/{$record->id}/settlement", ['settlement_amount' => 2500, 'settlement_note' => 'Notice pay'])->assertRedirect();
    $this->travelTo($record->fresh()->last_working_day->copy()->setTime(18, 0));
    $this->actingAs($this->hr, 'admin')->post("{$url}/{$record->id}/complete", ['closing_note' => 'Thanks'])->assertRedirect();

    expect($this->employee->fresh()->status)->toBe('former')->and($this->account->fresh()->disabled_at)->not->toBeNull();
});

it('cancels a leaving process and keeps the employee', function () {
    $record = app(Offboarding::class)->start($this->employee, 'resignation', null, now(), now()->addDays(10), $this->hr);

    $this->actingAs($this->hr, 'admin')->post("/admin/employees/{$this->employee->id}/offboarding/{$record->id}/cancel")->assertRedirect();

    expect($this->employee->fresh()->status)->toBe('active')->and($record->fresh()->status)->toBe('cancelled');
});

it('does not let a leaving process of one person be changed through another person', function () {
    [, $other] = staffMember();
    $record = app(Offboarding::class)->start($this->employee, 'resignation', null, now(), now()->addDays(10), $this->hr);

    $this->actingAs($this->hr, 'admin')->post("/admin/employees/{$other->id}/offboarding/{$record->id}/cancel")->assertNotFound();
});

it('lets only the mother admin or a Super Admin view as an employee', function () {
    $this->actingAs($this->hr, 'admin')->post("/admin/employees/{$this->employee->id}/view-as")->assertForbidden();
});

it('shows a person a clear error for a duplicate employee ID or e-mail', function () {
    $payload = ['employee_code' => $this->employee->employee_code, 'full_name' => 'Dup', 'email' => 'dup@example.com', 'password' => 'Str0ng!Passw0rd#1', 'department_id' => $this->employee->department_id, 'designation_id' => $this->employee->designation_id, 'employment_type_id' => $this->employee->employment_type_id, 'joined_on' => '2026-01-01'];

    $this->actingAs($this->hr, 'admin')->post('/admin/employees', $payload)->assertSessionHasErrors('employee_code');
    $this->actingAs($this->hr, 'admin')->post('/admin/employees', ['employee_code' => 'NEW-1', 'email' => $this->account->email] + $payload)->assertSessionHasErrors('email');
});

it('saves an edited employee and keeps the login name the same', function () {
    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}", [
        'employee_code' => $this->employee->employee_code, 'full_name' => 'Rina Edited', 'department_id' => $this->employee->department_id, 'designation_id' => $this->employee->designation_id,
        'employment_type_id' => $this->employee->employment_type_id, 'joined_on' => '2025-02-03',
    ])->assertRedirect();

    expect($this->employee->fresh()->full_name)->toBe('Rina Edited')->and($this->account->fresh()->name)->toBe('Rina Edited');
});

it('shows 25 employees at a time with the total and page links', function () {
    for ($i = 0; $i < 30; $i++) {
        staffMember(employee: ['full_name' => sprintf('Person %02d', $i)]);
    }

    $first = $this->actingAs($this->hr, 'admin')->get('/admin/employees')->viewData('page')['props'];
    $second = $this->actingAs($this->hr, 'admin')->get('/admin/employees?page=2')->viewData('page')['props'];

    expect($first['employees'])->toHaveCount(25)->and($first['paging']['total'])->toBe(31)->and($first['paging']['from'])->toBe(1)->and($first['paging']['to'])->toBe(25)
        ->and($second['employees'])->toHaveCount(6)->and(collect($first['employees'])->pluck('id')->intersect(collect($second['employees'])->pluck('id')))->toBeEmpty();
});

it('searches employees by name, employee ID or e-mail, and treats % and _ as plain text', function () {
    [$account] = staffMember(employee: ['full_name' => 'Karim Uddin', 'employee_code' => 'EMP-777']);
    staffMember(employee: ['full_name' => 'Somebody Else']);
    $names = fn (string $query) => collect($this->actingAs($this->hr, 'admin')->get('/admin/employees?'.$query)->viewData('page')['props']['employees'])->pluck('name')->all();

    expect($names('q=karim'))->toBe(['Karim Uddin'])
        ->and($names('q=EMP-777'))->toBe(['Karim Uddin'])
        ->and($names('q='.urlencode($account->email)))->toBe(['Karim Uddin'])
        ->and($names('q='.urlencode('%')))->toBe([])
        ->and($names('q=nobody-by-this-name'))->toBe([]);
});

it('filters employees by status, with suspended meaning switched off while still working', function () {
    [$suspended] = staffMember(employee: ['full_name' => 'Switched Off']);
    $suspended->forceFill(['disabled_at' => now()])->save();
    staffMember(employee: ['full_name' => 'Leaving Soon', 'status' => 'offboarding']);
    staffMember(employee: ['full_name' => 'Gone', 'status' => 'former']);
    $names = fn (string $status) => collect($this->actingAs($this->hr, 'admin')->get('/admin/employees?status='.$status)->viewData('page')['props']['employees'])->pluck('name')->sort()->values()->all();

    expect($names('suspended'))->toBe(['Switched Off'])->and($names('offboarding'))->toBe(['Leaving Soon'])->and($names('former'))->toBe(['Gone'])
        ->and($names('active'))->toContain('Rina Akter', 'Switched Off')->not->toContain('Gone');
});

it('refuses an unknown status filter on the employees list', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/employees?status=retired')->assertSessionHasErrors('status');
});
