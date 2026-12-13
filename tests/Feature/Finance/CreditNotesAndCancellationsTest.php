<?php

use App\Models\Admin;
use App\Models\CreditNote;
use App\Models\Invoice;
use App\Models\ServiceOrder;
use App\Support\Invoicing\CreditNotes;
use App\Support\Invoicing\OrderCancellations;
use App\Support\Projects\Projects;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->accounts = Admin::factory()->withPermissions(['invoices'])->create();
    $this->built = projectWithTask(orderTotal: '20000.00');
    $this->order = ServiceOrder::withoutGlobalScopes()->findOrFail($this->built['order']);
});

function invoiceFor($test, string $amount = '10000', string $status = 'issued', string $paid = '0'): Invoice
{
    $id = (string) Str::ulid();
    insertRow('invoices', ['id' => $id, 'company_id' => $test->order->company_id, 'service_order_id' => $test->order->id, 'position' => (int) DB::table('invoices')->where('service_order_id', $test->order->id)->max('position') + 1, 'label' => 'Part', 'currency' => 'BDT', 'percent' => 50, 'amount' => $amount, 'vat_amount' => 0, 'status' => $status, 'paid_amount' => $paid], 'pgsql');

    return Invoice::withoutGlobalScopes()->findOrFail($id);
}

describe('credit notes', function () {
    beforeEach(fn () => $this->credits = app(CreditNotes::class));

    it('applies a small credit at once, lowering what is owed', function () {
        $invoice = invoiceFor($this);

        $note = $this->credits->create($invoice, '1000', 'goodwill', $this->accounts);

        expect($note->status)->toBe('applied')->and($note->reference)->toStartWith('CN')->and($invoice->refresh()->outstanding())->toBe('9000.00');
    });

    it('waits for a Super Admin above the limit and changes nothing until then', function () {
        $invoice = invoiceFor($this);

        $note = $this->credits->create($invoice, '6000', 'big discount', $this->accounts);

        expect($note->status)->toBe('pending')->and($invoice->refresh()->outstanding())->toBe('10000.00');

        $this->credits->decide($note, true, $this->boss);

        expect($note->refresh()->status)->toBe('applied')->and($invoice->refresh()->outstanding())->toBe('4000.00');
    });

    it('is turned down by a Super Admin without touching the invoice', function () {
        $invoice = invoiceFor($this);
        $note = $this->credits->create($invoice, '6000', 'x', $this->accounts);

        $this->credits->decide($note, false, $this->boss);

        expect($note->refresh()->status)->toBe('rejected')->and($invoice->refresh()->outstanding())->toBe('10000.00');
    });

    it('is decided by a Super Admin only, and only once', function () {
        $note = $this->credits->create(invoiceFor($this), '6000', 'x', $this->accounts);

        expect(fn () => $this->credits->decide($note, true, $this->accounts))->toThrow(ValidationException::class);

        $this->credits->decide($note, true, $this->boss);

        expect(fn () => $this->credits->decide($note->refresh(), true, $this->boss))->toThrow(ValidationException::class);
    });

    it('marks the invoice paid when the credit clears what is left', function () {
        $invoice = invoiceFor($this, '1000', 'issued', '400');

        $this->credits->create($invoice, '600', 'rest waived', $this->accounts);

        expect($invoice->refresh()->status)->toBe(Invoice::PAID);
    });

    it('refuses nothing, more than is owed, and an invoice that is not issued', function () {
        $invoice = invoiceFor($this, '1000');

        expect(fn () => $this->credits->create($invoice, '0', 'x', $this->accounts))->toThrow(ValidationException::class)
            ->and(fn () => $this->credits->create($invoice, '1000.01', 'x', $this->accounts))->toThrow(ValidationException::class)
            ->and(fn () => $this->credits->create(invoiceFor($this, '500', 'draft'), '100', 'x', $this->accounts))->toThrow(ValidationException::class)
            ->and(fn () => $this->credits->create(invoiceFor($this, '500', 'paid'), '100', 'x', $this->accounts))->toThrow(ValidationException::class);
    });

    it('cannot be applied twice for more than the invoice holds', function () {
        $invoice = invoiceFor($this, '1000');
        $this->credits->create($invoice, '700', 'a', $this->accounts);

        $this->credits->create($invoice->refresh(), '400', 'b', $this->accounts);
    })->throws(ValidationException::class);
});

describe('cancelling an order', function () {
    beforeEach(fn () => $this->cancel = app(OrderCancellations::class));

    it('voids unpaid invoices and keeps ones that have money on them', function () {
        $unpaid = invoiceFor($this, '10000', 'issued');
        $draft = invoiceFor($this, '5000', 'draft');
        $partly = invoiceFor($this, '5000', 'partially_paid', '1000');

        $voided = $this->cancel->cancel($this->order, 'client withdrew', $this->boss);

        expect($voided)->toBe(2)->and($unpaid->refresh()->status)->toBe(Invoice::VOID)->and($draft->refresh()->status)->toBe(Invoice::VOID)->and($partly->refresh()->status)->toBe('partially_paid')
            ->and($this->order->refresh()->cancelled_at)->not->toBeNull()->and($this->order->cancellation_reason)->toBe('client withdrew');
    });

    it('cannot be done twice', function () {
        $this->cancel->cancel($this->order, 'x', $this->boss);

        $this->cancel->cancel($this->order->refresh(), 'again', $this->boss);
    })->throws(ValidationException::class);

    it('stops a project being made from a cancelled order', function () {
        $this->cancel->cancel($this->order, 'x', $this->boss);
        DB::table('projects')->delete();

        app(Projects::class)->createFromOrder($this->order->refresh(), null, null);
    })->throws(ValidationException::class);
});

describe('refunds', function () {
    beforeEach(function () {
        $this->cancel = app(OrderCancellations::class);
        $invoice = invoiceFor($this, '10000', 'paid', '10000');
        insertRow('invoice_payments', ['id' => (string) Str::ulid(), 'receipt_reference' => 'RC-1', 'invoice_id' => $invoice->id, 'company_id' => $this->order->company_id, 'method' => 'cash', 'amount' => 10000, 'received_on' => '2026-03-10'], 'pgsql');
    });

    it('can give back what was paid, in parts, and not a taka more', function () {
        expect($this->cancel->refundable($this->order))->toBe('10000.00');

        $this->cancel->refund($this->order, '4000', 'cash', '2026-04-01', 'part', $this->boss);

        expect($this->cancel->refundable($this->order))->toBe('6000.00')
            ->and(fn () => $this->cancel->refund($this->order, '6000.01', 'cash', '2026-04-02', 'too much', $this->boss))->toThrow(ValidationException::class);

        $this->cancel->refund($this->order, '6000', 'bank_transfer', '2026-04-03', 'rest', $this->boss);

        expect($this->cancel->refundable($this->order))->toBe('0.00');
    });
});

it('sends credit note and refund actions through the invoices permission', function () {
    $other = Admin::factory()->withPermissions(['blogs'])->create();
    $invoice = invoiceFor($this);

    $this->actingAs($other, 'admin')->post(route('admin.invoices.credit-notes.store', $invoice->id), ['amount' => 100, 'reason' => 'x'])->assertForbidden();

    expect(CreditNote::query()->count())->toBe(0);
});
