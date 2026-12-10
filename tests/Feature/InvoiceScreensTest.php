<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\InvoicePayment;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\User;
use App\Support\Invoicing\Invoices;
use App\Support\Quotations\Quotations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;

function asAccounts($test, Admin $admin)
{
    $test->flushSession();

    return $test->actingAs($admin, 'admin');
}

function invoiceMails(string $email): array
{
    return Mail::queued(OrderFlowMail::class, fn (OrderFlowMail $mail) => $mail->hasTo($email))->values()->all();
}

beforeEach(function () {
    Mail::fake();
    Storage::fake('local');
    $this->company = Company::factory()->create(['name' => 'Green Homes Ltd']);
    $this->client = User::factory()->create(['email' => 'client@green.test']);
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create();
    $this->accounts = Admin::factory()->withPermissions(['invoices'])->create(['name' => 'Accounts']);
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video', 'slug' => 'video']);
    $service->publishForm();
    $request = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-00001',
        'company_id' => $this->company->id,
        'service_id' => $service->id,
        'service_form_version_id' => $service->latestFormVersion()->id,
        'answers' => [],
        'submitted_at' => now(),
    ]);
    $quotations = app(Quotations::class);
    $quotation = $quotations->create($request, $this->counselor, [
        'currency' => 'BDT',
        'lines' => [['description' => 'Video', 'quantity' => 1, 'unit_price' => 10000]],
        'payment_terms' => [['label' => 'Advance', 'percent' => 50], ['label' => 'On delivery', 'percent' => 50]],
    ]);
    $quotations->send($quotation, $this->counselor);
    $this->order = $quotations->approve($quotation->refresh(), $this->client, null, null);
    [$this->first, $this->second] = $this->order->invoices()->get()->all();
    Mail::fake();
});

describe('staff', function () {
    it('keeps every invoice screen away from guests and from staff without the permission', function () {
        $this->get(route('admin.invoices.index'))->assertRedirect(route('admin.login'));

        $other = Admin::factory()->withPermissions(['blogs'])->create();
        $calls = [
            ['get', route('admin.invoices.index')],
            ['get', route('admin.invoices.show', $this->first)],
            ['post', route('admin.invoices.issue', $this->first)],
            ['post', route('admin.invoices.payments.store', $this->first)],
            ['post', route('admin.invoices.void', $this->first)],
            ['get', route('admin.invoices.pdf', $this->first)],
        ];

        foreach ($calls as [$method, $url]) {
            asAccounts($this, $other)->{$method}($url)->assertForbidden();
        }
    });

    it('lists invoices, drafts included, and filters them', function () {
        app(Invoices::class)->issue($this->first);

        asAccounts($this, $this->accounts)->get(route('admin.invoices.index'))
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Invoice/Index')->has('invoices', 2)->where('invoices.0.status', 'issued'));

        asAccounts($this, $this->accounts)->get(route('admin.invoices.index', ['status' => 'draft']))
            ->assertInertia(fn (Assert $page) => $page->has('invoices', 1)->where('invoices.0.status', 'draft'));
    });

    it('lists only overdue invoices when asked', function () {
        app(Invoices::class)->issue($this->first, now()->addDay());
        $this->travel(3)->days();

        asAccounts($this, $this->accounts)->get(route('admin.invoices.index', ['status' => 'overdue']))
            ->assertInertia(fn (Assert $page) => $page->has('invoices', 1)->where('invoices.0.overdue', true));
    });

    it('issues an invoice, numbers it and emails the client', function () {
        asAccounts($this, $this->accounts)->post(route('admin.invoices.issue', $this->first), ['due_on' => now()->addDays(10)->toDateString()])
            ->assertSessionHas('success');

        $this->first->refresh();

        expect($this->first->status)->toBe('issued')
            ->and($this->first->reference)->toBe('INV-'.now()->year.'-00001')
            ->and(invoiceMails('client@green.test'))->toHaveCount(1)
            ->and(invoiceMails('client@green.test')[0]->subjectLine)->toBe("Invoice {$this->first->reference} is ready");
    });

    it('refuses a past due date and a second issue', function () {
        asAccounts($this, $this->accounts)->post(route('admin.invoices.issue', $this->first), ['due_on' => now()->subDay()->toDateString()])
            ->assertSessionHasErrors('due_on');

        asAccounts($this, $this->accounts)->post(route('admin.invoices.issue', $this->first));
        asAccounts($this, $this->accounts)->post(route('admin.invoices.issue', $this->first))->assertSessionHasErrors('invoice');

        Mail::assertQueuedCount(1);
    });

    it('records a payment, issues the receipt and emails it', function () {
        app(Invoices::class)->issue($this->first);

        asAccounts($this, $this->accounts)->post(route('admin.invoices.payments.store', $this->first), [
            'method' => 'bank_transfer', 'amount' => '5750', 'note' => 'DBBL 991',
        ])->assertSessionHas('success');

        $payment = InvoicePayment::withoutGlobalScopes()->firstOrFail();

        expect($this->first->refresh()->status)->toBe('paid')
            ->and($payment->recorded_by_name)->toBe('Accounts')
            ->and(invoiceMails('client@green.test'))->toHaveCount(1)
            ->and(invoiceMails('client@green.test')[0]->subjectLine)->toContain($payment->receipt_reference);
    });

    it('needs the tax certificate when tax was withheld, and stores it privately', function () {
        app(Invoices::class)->issue($this->first);
        $url = route('admin.invoices.payments.store', $this->first);

        asAccounts($this, $this->accounts)->post($url, ['method' => 'bank_transfer', 'amount' => '5000', 'tax_withheld' => '750'])
            ->assertSessionHasErrors('certificate');
        expect(InvoicePayment::withoutGlobalScopes()->count())->toBe(0);

        asAccounts($this, $this->accounts)->post($url, [
            'method' => 'bank_transfer', 'amount' => '5000', 'tax_withheld' => '750',
            'certificate' => UploadedFile::fake()->create('vds.pdf', 100, 'application/pdf'),
        ])->assertSessionHas('success');

        $payment = InvoicePayment::withoutGlobalScopes()->firstOrFail();

        expect($this->first->refresh()->status)->toBe('paid');
        Storage::disk('local')->assertExists($payment->certificate_path);

        asAccounts($this, $this->accounts)->get(route('admin.invoices.payments.certificate', [$this->first, $payment]))->assertOk();
    });

    it('rejects a certificate that is not a pdf or image', function () {
        app(Invoices::class)->issue($this->first);

        asAccounts($this, $this->accounts)->post(route('admin.invoices.payments.store', $this->first), [
            'method' => 'cash', 'amount' => '100', 'tax_withheld' => '10',
            'certificate' => UploadedFile::fake()->create('virus.exe', 10, 'application/x-msdownload'),
        ])->assertSessionHasErrors('certificate');
    });

    it('refuses an overpayment with a message', function () {
        app(Invoices::class)->issue($this->first);

        asAccounts($this, $this->accounts)->post(route('admin.invoices.payments.store', $this->first), ['method' => 'cash', 'amount' => '9999'])
            ->assertSessionHasErrors('amount');

        expect(InvoicePayment::withoutGlobalScopes()->count())->toBe(0);
        Mail::assertNothingQueued();
    });

    it('voids an unpaid invoice', function () {
        asAccounts($this, $this->accounts)->post(route('admin.invoices.void', $this->second))->assertSessionHas('success');

        expect($this->second->refresh()->status)->toBe('void');
    });

    it('serves the invoice and receipt PDFs, and nothing for a draft', function () {
        Pdf::fake();
        app(Invoices::class)->issue($this->first);
        $payment = app(Invoices::class)->recordPayment($this->first, ['method' => 'cash', 'amount' => '100'], $this->accounts);

        asAccounts($this, $this->accounts)->get(route('admin.invoices.pdf', $this->first))->assertOk();
        asAccounts($this, $this->accounts)->get(route('admin.invoices.payments.receipt', [$this->first, $payment]))->assertOk();
        asAccounts($this, $this->accounts)->get(route('admin.invoices.pdf', $this->second))->assertNotFound();

        Pdf::assertRespondedWithPdf(fn (PdfBuilder $pdf) => $pdf->contains($this->first->reference));
    });
});

describe('client', function () {
    it('keeps invoices away from guests and unverified clients', function () {
        $this->get(route('invoices.index'))->assertRedirect(route('login'));

        $unverified = User::factory()->unverified()->create();
        $this->actingAs($unverified, 'web')->get(route('invoices.index'))->assertRedirect(route('verification.notice'));
    });

    it('shows issued invoices only, never drafts or cancelled ones', function () {
        app(Invoices::class)->issue($this->first);
        app(Invoices::class)->void($this->second);

        $this->actingAs($this->client, 'web')->get(route('invoices.index'))
            ->assertInertia(fn (Assert $page) => $page->component('Invoices/Index')->has('invoices', 1)->where('invoices.0.reference', $this->first->refresh()->reference));

        $this->actingAs($this->client, 'web')->get(route('invoices.show', $this->second))->assertNotFound();
        $this->actingAs($this->client, 'web')->get(route('invoices.pdf', $this->second))->assertNotFound();
    });

    it('shows an invoice with what is still owed and its receipts', function () {
        app(Invoices::class)->issue($this->first);
        app(Invoices::class)->recordPayment($this->first, ['method' => 'cash', 'amount' => '1000'], $this->accounts);

        $this->actingAs($this->client, 'web')->get(route('invoices.show', $this->first))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Invoices/Show')
                ->where('invoice.outstanding', '4750.00')
                ->where('invoice.status', 'partially_paid')
                ->has('payments', 1)
                ->where('payments.0.amount', '1000.00'));
    });

    it('downloads the invoice and receipt PDFs of its own company', function () {
        Pdf::fake();
        app(Invoices::class)->issue($this->first);
        $payment = app(Invoices::class)->recordPayment($this->first, ['method' => 'cash', 'amount' => '100'], $this->accounts);

        $this->actingAs($this->client, 'web')->get(route('invoices.pdf', $this->first))->assertOk();
        $this->actingAs($this->client, 'web')->get(route('invoices.receipt', [$this->first, $payment]))->assertOk();
    });

    it('never shows another company an invoice, its PDF or its receipts', function () {
        app(Invoices::class)->issue($this->first);
        $payment = app(Invoices::class)->recordPayment($this->first, ['method' => 'cash', 'amount' => '100'], $this->accounts);
        $stranger = User::factory()->create();
        $stranger->forceFill(['company_id' => Company::factory()->create()->id])->save();

        $this->actingAs($stranger, 'web')->get(route('invoices.index'))->assertInertia(fn (Assert $page) => $page->has('invoices', 0));
        $this->actingAs($stranger, 'web')->get(route('invoices.show', $this->first))->assertNotFound();
        $this->actingAs($stranger, 'web')->get(route('invoices.pdf', $this->first))->assertNotFound();
        $this->actingAs($stranger, 'web')->get(route('invoices.receipt', [$this->first, $payment]))->assertNotFound();
    });

    it('does not hand out a receipt that belongs to a different invoice', function () {
        app(Invoices::class)->issue($this->first);
        app(Invoices::class)->issue($this->second);
        $payment = app(Invoices::class)->recordPayment($this->first, ['method' => 'cash', 'amount' => '100'], $this->accounts);

        $this->actingAs($this->client, 'web')->get(route('invoices.receipt', [$this->second, $payment]))->assertNotFound();
    });
});
