<?php

use App\Models\Admin;
use App\Models\Expense;
use App\Support\AgencySettings;
use App\Support\Finance\Budgets;
use App\Support\Finance\Expenses;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    Storage::fake('local');
    AgencySettings::set('finance.receipt_required_over', 1000);
    $this->expenses = app(Expenses::class);
    $this->budgets = app(Budgets::class);
    $this->category = insertRow('expense_categories', ['name' => 'Travel', 'is_active' => true], 'pgsql');
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->account, $this->employee] = staffMember(departmentId: $this->department);
    $this->accountsStaff = Admin::factory()->withPermissions(['expenses'])->create();
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

function spend($test, string $amount = '500', ?UploadedFile $receipt = null, ?string $project = null): Expense
{
    return $test->expenses->submit($test->employee, $test->category, $amount, now()->toDateString(), 'Taxi', $receipt, $project);
}

describe('submitting an expense', function () {
    it('waits for approval and gets a number', function () {
        $expense = spend($this);

        expect($expense->status)->toBe('pending')->and($expense->reference)->toStartWith('EXP-');
    });

    it('needs a receipt above the limit, and keeps it privately', function () {
        expect(fn () => spend($this, '1500'))->toThrow(ValidationException::class);

        $expense = spend($this, '1500', UploadedFile::fake()->create('r.pdf', 20, 'application/pdf'));

        Storage::disk('local')->assertExists($expense->receipt_path);
    });

    it('refuses an amount of nothing', function () {
        spend($this, '0');
    })->throws(ValidationException::class);

    it('warns when another expense looks the same, without refusing it', function () {
        $first = spend($this);
        $second = spend($this);

        expect($second->duplicate_warning)->toContain($first->reference)->and($first->duplicate_warning)->toBeNull();
    });

    it('lets a person claim only against a project they work on', function () {
        $mine = projectWithTask($this->department, ['pm_employee_id' => $this->employee->id])['project'];
        $other = projectWithTask($this->department)['project'];

        expect(spend($this, '500', null, $mine->id)->project_id)->toBe($mine->id)
            ->and(fn () => spend($this, '500', null, $other->id))->toThrow(ValidationException::class);
    });
});

describe('approving an expense', function () {
    it('goes to the Team Leader first, then to accounts, then can be paid back', function () {
        $expense = spend($this);

        expect($this->expenses->mayDecide($expense, $this->leaderAccount))->toBeTrue()
            ->and($this->expenses->mayDecide($expense, $this->accountsStaff))->toBeFalse();

        $this->expenses->decide($expense, true, null, $this->leaderAccount);
        expect($expense->refresh()->status)->toBe('pending')->and($this->expenses->mayDecide($expense, $this->accountsStaff))->toBeTrue();

        $this->expenses->decide($expense, true, null, $this->accountsStaff);
        expect($expense->refresh()->status)->toBe('approved');

        $this->expenses->reimburse($expense);
        expect($expense->refresh()->status)->toBe('reimbursed');
    });

    it('is rejected by either step', function () {
        $expense = spend($this);

        $this->expenses->decide($expense, false, 'not allowed', $this->leaderAccount);

        expect($expense->refresh()->status)->toBe('rejected');
    });

    it('refuses a decision from a stranger or from the person themselves', function () {
        $expense = spend($this);

        expect(fn () => $this->expenses->decide($expense, true, null, $this->accountsStaff))->toThrow(ValidationException::class)
            ->and(fn () => $this->expenses->decide($expense, true, null, $this->account))->toThrow(ValidationException::class);
    });

    it('pays back only an approved expense', function () {
        $this->expenses->reimburse(spend($this));
    })->throws(ValidationException::class);

    it('goes straight to a Super Admin for a Team Leader\'s own expense', function () {
        $expense = $this->expenses->submit($this->leader, $this->category, '300', now()->toDateString(), 'Fuel', null);

        expect($this->expenses->mayDecide($expense, $this->boss))->toBeTrue()->and($this->expenses->mayDecide($expense, $this->leaderAccount))->toBeFalse();
    });
});

describe('project budgets', function () {
    beforeEach(function () {
        $this->project = projectWithTask($this->department, ['pm_employee_id' => $this->employee->id])['project'];
    });

    it('is set once, then only grows by approval', function () {
        $this->budgets->setBudget($this->project, '10000');

        expect(fn () => $this->budgets->setBudget($this->project->refresh(), '20000'))->toThrow(ValidationException::class);
    });

    it('needs a budget before extra can be asked for, and one request at a time', function () {
        expect(fn () => $this->budgets->requestExtra($this->project, '500', 'more shoots', $this->boss))->toThrow(ValidationException::class);

        $this->budgets->setBudget($this->project, '10000');
        $this->budgets->requestExtra($this->project->refresh(), '500', 'more shoots', $this->leaderAccount);

        expect(fn () => $this->budgets->requestExtra($this->project, '100', 'again', $this->leaderAccount))->toThrow(ValidationException::class);
    });

    it('adds the extra only when a Super Admin approves', function () {
        $this->budgets->setBudget($this->project, '10000');
        $request = $this->budgets->requestExtra($this->project->refresh(), '2500', 'more shoots', $this->leaderAccount);

        expect(fn () => $this->budgets->decide($request, true, $this->accountsStaff))->toThrow(ValidationException::class);

        $this->budgets->decide($request, true, $this->boss);

        expect((float) $this->project->refresh()->budget)->toBe(12500.0)->and($request->refresh()->status)->toBe('approved');
    });

    it('leaves the budget alone when refused', function () {
        $this->budgets->setBudget($this->project, '10000');
        $request = $this->budgets->requestExtra($this->project->refresh(), '2500', 'x', $this->leaderAccount);

        $this->budgets->decide($request, false, $this->boss);

        expect((float) $this->project->refresh()->budget)->toBe(10000.0);
    });

    it('counts only approved and paid-back expenses as spent, and says when over', function () {
        $this->budgets->setBudget($this->project, '600');
        $pending = spend($this, '500', null, $this->project->id);
        $approved = spend($this, '400', null, $this->project->id);
        $approved->update(['status' => 'approved']);

        $summary = $this->budgets->summary($this->project->refresh());

        expect($summary['spent'])->toBe('400.00')->and($summary['over'])->toBeFalse();

        $pending->update(['status' => 'reimbursed']);

        expect($this->budgets->summary($this->project->refresh())['over'])->toBeTrue();
    });
});
