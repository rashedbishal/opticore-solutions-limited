<?php

use App\Models\Admin;
use App\Models\DocumentTemplate;
use App\Models\EmployeeDocument;
use App\Support\Payroll\Payroll;
use Illuminate\Support\Facades\Storage;
use Spatie\LaravelPdf\Facades\Pdf;

beforeEach(function () {
    Storage::fake('local');
    Pdf::fake();
    $this->hr = Admin::factory()->withPermissions(['employees'])->create();
    [, $this->employee] = staffMember(employee: ['full_name' => 'Rina Akter', 'joined_on' => '2025-02-03']);
    $this->template = DocumentTemplate::create(['title' => 'Joining letter', 'body' => 'Dear {{name}}, you join {{department}} as {{designation}} on {{joined_on}}.']);
});

function makeLetter($test, ?DocumentTemplate $template = null)
{
    return $test->actingAs($test->hr, 'admin')->post(route('admin.employees.paperwork.templates.generate', ($template ?? $test->template)->id), ['employee_id' => $test->employee->id]);
}

it('files a letter in the person\'s documents and fills in their details', function () {
    makeLetter($this)->assertRedirect();

    $document = EmployeeDocument::query()->firstOrFail();

    expect($document->employee_id)->toBe($this->employee->id)->and($document->title)->toBe('Joining letter')->and($document->getAttribute('version'))->toBe(1);
    Pdf::assertSaved(fn ($pdf) => $pdf->contains('Rina Akter') && $pdf->contains('3 February 2025'));
});

it('makes a revised letter version two and keeps version one', function () {
    makeLetter($this);
    makeLetter($this);

    $documents = EmployeeDocument::query()->orderBy('id')->get();

    expect($documents)->toHaveCount(2)
        ->and($documents->pluck('version')->all())->toBe([1, 2])
        ->and($documents[1]->title)->toBe('Joining letter (v2)')
        ->and($documents[0]->file_path)->not->toBe($documents[1]->file_path);
});

it('counts versions separately for each template and each person', function () {
    $other = DocumentTemplate::create(['title' => 'Warning', 'body' => 'Dear {{name}}']);
    [, $second] = staffMember();

    makeLetter($this);
    makeLetter($this, $other);
    $this->actingAs($this->hr, 'admin')->post(route('admin.employees.paperwork.templates.generate', $this->template->id), ['employee_id' => $second->id]);

    expect(EmployeeDocument::query()->pluck('version')->unique()->all())->toBe([1]);
});

it('leaves a placeholder it does not know as written', function () {
    $this->template->update(['body' => 'Hello {{name}} {{nonsense}}']);

    makeLetter($this);

    Pdf::assertSaved(fn ($pdf) => $pdf->contains('{{nonsense}}'));
});

it('refuses a salary placeholder to someone who may not see salaries', function () {
    $this->template->update(['body' => 'Your pay is {{salary}}']);

    makeLetter($this)->assertForbidden();

    expect(EmployeeDocument::query()->count())->toBe(0);
});

it('lets payroll staff put the salary in a letter', function () {
    $payroll = Admin::factory()->withPermissions(['employees', 'payroll'])->create();
    app(Payroll::class)->setSalary($this->employee, '30000', '2025-01-01', 'bank', null);
    $this->template->update(['body' => 'Your pay is {{salary}}']);

    $this->actingAs($payroll, 'admin')->post(route('admin.employees.paperwork.templates.generate', $this->template->id), ['employee_id' => $this->employee->id])->assertRedirect();

    Pdf::assertSaved(fn ($pdf) => $pdf->contains('30000.00 BDT'));
});

it('is closed to staff without the employees permission', function () {
    $other = Admin::factory()->withPermissions(['blogs'])->create();

    $this->actingAs($other, 'admin')->post(route('admin.employees.paperwork.templates.generate', $this->template->id), ['employee_id' => $this->employee->id])->assertForbidden();
});
