<?php

use App\Models\AccountantReview;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\LedgerAccount;
use App\Support\AgencySettings;
use App\Support\Finance\AccountantSignOff;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->signOff = app(AccountantSignOff::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->accounts = Admin::factory()->withPermissions(['accounting'])->create();
});

afterEach(fn () => AgencySettings::set('accounting.require_signoff', 0));

function sign(string $item, string $status = 'approved'): void
{
    app(AccountantSignOff::class)->record($item, $status, 'A. Rahman', 'a@firm.test', $status === 'approved' ? null : 'Fix the codes', Admin::factory()->create());
}

it('starts with nothing reviewed', function () {
    expect($this->signOff->state('chart_of_accounts'))->toBe('pending')->and($this->signOff->clearedToClose())->toBeFalse();
});

it('counts a part as approved once the accountant approves it', function () {
    sign('chart_of_accounts');

    expect($this->signOff->state('chart_of_accounts'))->toBe('approved');
});

it('shows a part as stale when the chart changes after its approval', function () {
    sign('chart_of_accounts');

    LedgerAccount::query()->create(['code' => '9999', 'name' => 'New account', 'type' => 'expense', 'is_active' => true]);

    expect($this->signOff->state('chart_of_accounts'))->toBe('stale');
});

it('shows changes requested until the next review', function () {
    sign('chart_of_accounts', 'changes_requested');
    expect($this->signOff->state('chart_of_accounts'))->toBe('changes_requested');

    sign('chart_of_accounts');
    expect($this->signOff->state('chart_of_accounts'))->toBe('approved');
});

it('is cleared to close only when both the chart and the statements are approved', function () {
    sign('chart_of_accounts');
    expect($this->signOff->clearedToClose())->toBeFalse();

    sign('statements');
    expect($this->signOff->clearedToClose())->toBeTrue();

    sign('year_end_close', 'changes_requested'); // not one of the required parts
    expect($this->signOff->clearedToClose())->toBeTrue();
});

it('refuses an unknown item or decision', function () {
    expect(fn () => $this->signOff->state('payroll'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => $this->signOff->record('statements', 'maybe', 'A', null, null, $this->boss))->toThrow(InvalidArgumentException::class);
});

it('is not required to close unless it is switched on', function () {
    expect($this->signOff->requiredToClose())->toBeFalse();

    AgencySettings::set('accounting.require_signoff', 1);

    expect($this->signOff->requiredToClose())->toBeTrue();
});

describe('closing a year', function () {
    beforeEach(fn () => AgencySettings::set('accounting.require_signoff', 1));

    it('is refused to accounting staff while the books are not signed off', function () {
        $this->actingAs($this->accounts, 'admin')->post(route('admin.accounting.close-year'), ['through' => '2025-12-31'])->assertSessionHas('error');

        expect(DB::table('books_locks')->count())->toBe(0);
    });

    it('is refused to the mother admin without a written reason', function () {
        $this->actingAs($this->boss, 'admin')->post(route('admin.accounting.close-year'), ['through' => '2025-12-31'])->assertSessionHas('error');

        expect(DB::table('books_locks')->count())->toBe(0);
    });

    it('lets the mother admin close it with a reason, and writes that to the audit log', function () {
        $this->actingAs($this->boss, 'admin')->post(route('admin.accounting.close-year'), ['through' => '2025-12-31', 'override_reason' => 'Accountant on leave'])->assertSessionHas('success');

        expect(Carbon::parse(DB::table('books_locks')->value('locked_through'))->toDateString())->toBe('2025-12-31')
            ->and(AuditLog::on('admin')->where('reason', 'Accountant on leave')->exists())->toBeTrue();
    });

    it('lets a Super Admin close it once the chart and statements are signed off', function () {
        sign('chart_of_accounts');
        sign('statements');
        $superAdmin = Admin::factory()->fullAccess()->create();

        $this->actingAs($superAdmin, 'admin')->post(route('admin.accounting.close-year'), ['through' => '2025-12-31'])->assertSessionHas('success');
    });

    it('closes without sign-off when it is not required', function () {
        AgencySettings::set('accounting.require_signoff', 0);
        $superAdmin = Admin::factory()->fullAccess()->create();

        $this->actingAs($superAdmin, 'admin')->post(route('admin.accounting.close-year'), ['through' => '2025-12-31'])->assertSessionHas('success');
    });

    it('never lets accounting staff who are not Super Admins close a year, signed off or not', function () {
        sign('chart_of_accounts');
        sign('statements');

        $this->actingAs($this->accounts, 'admin')->post(route('admin.accounting.close-year'), ['through' => '2025-12-31'])->assertSessionHasErrors('through');

        expect(DB::table('books_locks')->count())->toBe(0);
    });
});

describe('the review screen', function () {
    it('records a decision', function () {
        $this->actingAs($this->accounts, 'admin')->post(route('admin.accounting.review.store'), [
            'item' => 'statements', 'status' => 'approved', 'reviewer_name' => 'A. Rahman', 'reviewer_email' => 'a@firm.test',
        ])->assertRedirect();

        expect(AccountantReview::query()->where('item', 'statements')->value('status'))->toBe('approved');
    });

    it('needs notes when changes are requested', function () {
        $this->actingAs($this->accounts, 'admin')->post(route('admin.accounting.review.store'), [
            'item' => 'statements', 'status' => 'changes_requested', 'reviewer_name' => 'A. Rahman',
        ])->assertSessionHasErrors('notes');
    });

    it('refuses an unknown item', function () {
        $this->actingAs($this->accounts, 'admin')->post(route('admin.accounting.review.store'), ['item' => 'payroll', 'status' => 'approved', 'reviewer_name' => 'A'])->assertSessionHasErrors('item');
    });

    it('is closed to staff without accounting access', function () {
        $other = Admin::factory()->withPermissions(['blogs'])->create();

        $this->actingAs($other, 'admin')->get(route('admin.accounting.review.index'))->assertForbidden();
    });

    it('gives the chart of accounts as a spreadsheet to download', function () {
        $this->actingAs($this->accounts, 'admin')->get(route('admin.accounting.review.chart'))->assertOk()->assertDownload('chart-of-accounts.csv');
    });
});
