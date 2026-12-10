<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\Invoicing\Invoices;
use App\Support\Quotations\Quotations;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Confirms an order through the real quotation flow and returns it with its draft invoices. */
function confirmedOrder($test, array $content = []): ServiceOrder
{
    $quotations = app(Quotations::class);
    $quotation = $quotations->create($test->orderRequest, $test->counselor, array_merge([
        'currency' => 'BDT',
        'lines' => [['description' => 'Video', 'quantity' => 1, 'unit_price' => 10000]],
        'payment_terms' => [['label' => 'Advance', 'percent' => 50], ['label' => 'On delivery', 'percent' => 50]],
    ], $content));
    $quotations->send($quotation, $test->counselor);

    return $quotations->approve($quotation->refresh(), $test->client, '127.0.0.1', 'test');
}

beforeEach(function () {
    $this->invoices = app(Invoices::class);
    $this->company = Company::factory()->create();
    $this->client = User::factory()->create();
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create();
    $this->accounts = Admin::factory()->withPermissions(['invoices'])->create(['name' => 'Accounts']);
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video', 'slug' => 'video']);
    $service->publishForm();
    $this->orderRequest = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-00001',
        'company_id' => $this->company->id,
        'service_id' => $service->id,
        'service_form_version_id' => $service->latestFormVersion()->id,
        'answers' => [],
        'submitted_at' => now(),
    ]);
});

describe('creating invoices from an order', function () {
    it('makes one draft invoice per payment step as soon as the client approves', function () {
        $order = confirmedOrder($this);

        $invoices = Invoice::withoutGlobalScopes()->where('service_order_id', $order->id)->orderBy('position')->get();

        expect($invoices)->toHaveCount(2)
            ->and($invoices->pluck('label')->all())->toBe(['Advance', 'On delivery'])
            ->and($invoices->pluck('status')->unique()->all())->toBe(['draft'])
            ->and($invoices->pluck('reference')->filter()->all())->toBe([])
            ->and($invoices[0]->amount)->toBe('5750.00')
            ->and($invoices[1]->amount)->toBe('5750.00')
            ->and($invoices[0]->currency)->toBe('BDT');
    });

    it('splits VAT the same way and adds back up to the exact total', function () {
        $order = confirmedOrder($this, [
            'lines' => [['description' => 'Odd price', 'quantity' => 1, 'unit_price' => '1000.01']],
            'payment_terms' => [['label' => 'A', 'percent' => 33.33], ['label' => 'B', 'percent' => 33.33], ['label' => 'C', 'percent' => 33.34]],
        ]);

        $invoices = Invoice::withoutGlobalScopes()->where('service_order_id', $order->id)->get();
        $version = $order->quotation->currentVersion();

        expect(array_sum($invoices->pluck('amount')->map(fn ($v) => (float) $v)->all()))->toEqualWithDelta((float) $order->total, 0.001)
            ->and(round(array_sum($invoices->pluck('vat_amount')->map(fn ($v) => (float) $v)->all()), 2))->toBe(round((float) $version->vat_amount, 2))
            ->and((string) $invoices->sum(fn ($i) => (float) $i->amount))->not->toBeEmpty();
    });

    it('gives each order its own invoices only once', function () {
        $order = confirmedOrder($this);

        expect(Invoice::withoutGlobalScopes()->count())->toBe(2);
        expect(fn () => $this->invoices->createForOrder($order, $order->quotation->currentVersion()))->toThrow(QueryException::class);
    });
});

describe('issuing', function () {
    beforeEach(function () {
        $this->order = confirmedOrder($this);
        [$this->first, $this->second] = $this->order->invoices()->get()->all();
    });

    it('numbers invoices in one series, only when issued, with the default due date', function () {
        $this->invoices->issue($this->second);
        $this->invoices->issue($this->first);

        expect($this->second->reference)->toBe('INV-'.now()->year.'-00001')
            ->and($this->first->reference)->toBe('INV-'.now()->year.'-00002')
            ->and($this->first->status)->toBe('issued')
            ->and($this->first->due_on->toDateString())->toBe(now()->addDays(7)->toDateString())
            ->and($this->first->issued_at)->not->toBeNull();
    });

    it('accepts a chosen due date but not one in the past', function () {
        $this->invoices->issue($this->first, now()->addDays(30));

        expect($this->first->due_on->toDateString())->toBe(now()->addDays(30)->toDateString());
        expect(fn () => $this->invoices->issue($this->second, now()->subDay()))->toThrow(ValidationException::class);
        expect($this->second->refresh()->status)->toBe('draft');
    });

    it('does not skip a number when an issue is rolled back', function () {
        try {
            DB::transaction(function () {
                $this->invoices->issue($this->first);

                throw new RuntimeException('something later failed');
            });
        } catch (RuntimeException) {
        }

        $this->invoices->issue($this->second);

        expect($this->second->refresh()->reference)->toBe('INV-'.now()->year.'-00001')
            ->and($this->first->refresh()->reference)->toBeNull();
    });

    it('cannot be issued twice', function () {
        $this->invoices->issue($this->first);

        expect(fn () => $this->invoices->issue($this->first->refresh()))->toThrow(LogicException::class);
    });
});

describe('payments', function () {
    beforeEach(function () {
        $this->order = confirmedOrder($this);
        $this->invoice = $this->order->invoices()->first();
        $this->invoices->issue($this->invoice);
    });

    it('settles an invoice paid in full and gives a receipt number', function () {
        $payment = $this->invoices->recordPayment($this->invoice, ['method' => 'bank_transfer', 'amount' => '5750.00', 'note' => 'DBBL ref 123'], $this->accounts);

        expect($payment->receipt_reference)->toBe('REC-'.now()->year.'-00001')
            ->and($payment->recorded_by_name)->toBe('Accounts')
            ->and($this->invoice->status)->toBe('paid')
            ->and($this->invoice->paid_at)->not->toBeNull()
            ->and($this->invoice->outstanding())->toBe('0.00');
    });

    it('keeps a part payment open and numbers receipts one after another', function () {
        $first = $this->invoices->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '2000'], $this->accounts);

        expect($this->invoice->status)->toBe('partially_paid')
            ->and($this->invoice->outstanding())->toBe('3750.00');

        $second = $this->invoices->recordPayment($this->invoice, ['method' => 'online', 'amount' => '3750'], $this->accounts);

        expect($first->receipt_reference)->toBe('REC-'.now()->year.'-00001')
            ->and($second->receipt_reference)->toBe('REC-'.now()->year.'-00002')
            ->and($this->invoice->status)->toBe('paid');
    });

    it('counts tax withheld by the client as settled, with their certificate', function () {
        $this->invoices->recordPayment($this->invoice, ['method' => 'bank_transfer', 'amount' => '5000', 'tax_withheld' => '750', 'certificate_path' => 'certificates/vds.pdf'], $this->accounts);

        expect($this->invoice->status)->toBe('paid')
            ->and($this->invoice->paid_amount)->toBe('5000.00')
            ->and($this->invoice->tax_withheld_amount)->toBe('750.00')
            ->and($this->invoice->payments()->first()->certificate_path)->toBe('certificates/vds.pdf');
    });

    it('refuses more than is owed', function () {
        expect(fn () => $this->invoices->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '5750.01'], $this->accounts))->toThrow(ValidationException::class);
        expect(fn () => $this->invoices->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '5000', 'tax_withheld' => '800'], $this->accounts))->toThrow(ValidationException::class);

        expect(InvoicePayment::withoutGlobalScopes()->count())->toBe(0)
            ->and($this->invoice->refresh()->status)->toBe('issued');
    });

    it('refuses empty, negative and unknown-method payments', function (array $data) {
        expect(fn () => $this->invoices->recordPayment($this->invoice, $data, $this->accounts))->toThrow(ValidationException::class);
    })->with([
        'zero' => [['method' => 'cash', 'amount' => '0']],
        'negative' => [['method' => 'cash', 'amount' => '-5']],
        'unknown method' => [['method' => 'cheque', 'amount' => '10']],
        'no method' => [['amount' => '10']],
    ]);

    it('refuses payments on a draft, a paid or a void invoice', function () {
        $draft = $this->order->invoices()->where('position', 2)->first();

        expect(fn () => $this->invoices->recordPayment($draft, ['method' => 'cash', 'amount' => '10'], $this->accounts))->toThrow(LogicException::class);

        $this->invoices->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '5750'], $this->accounts);

        expect(fn () => $this->invoices->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '1'], $this->accounts))->toThrow(LogicException::class);
    });

    it('voids only an invoice without payments', function () {
        $this->invoices->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '100'], $this->accounts);

        expect(fn () => $this->invoices->void($this->invoice->refresh()))->toThrow(LogicException::class);

        $draft = $this->order->invoices()->where('position', 2)->first();
        expect($this->invoices->void($draft)->status)->toBe('void');
    });
});

it('keeps invoices private to their company', function () {
    $order = confirmedOrder($this);
    $stranger = User::factory()->create();
    $stranger->forceFill(['company_id' => Company::factory()->create()->id])->save();

    $this->actingAs($stranger, 'web');
    expect(Invoice::count())->toBe(0);

    $this->actingAs($this->client, 'web');
    expect(Invoice::count())->toBe(2);
});
