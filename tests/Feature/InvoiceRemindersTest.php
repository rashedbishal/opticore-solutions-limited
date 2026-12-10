<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\User;
use App\Support\Invoicing\Invoices;
use App\Support\Quotations\Quotations;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

function remindersTo(string $email): array
{
    return Mail::queued(OrderFlowMail::class, fn (OrderFlowMail $mail) => $mail->hasTo($email))->values()->all();
}

beforeEach(function () {
    $company = Company::factory()->create(['name' => 'Green Homes Ltd']);
    $client = User::factory()->create(['email' => 'client@green.test']);
    $client->forceFill(['company_id' => $company->id])->save();
    $counselor = Admin::factory()->withPermissions(['order-requests'])->create();
    $this->accounts = Admin::factory()->withPermissions(['invoices'])->create(['email' => 'accounts@opticore.test']);
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video', 'slug' => 'video']);
    $service->publishForm();
    $request = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-00001',
        'company_id' => $company->id,
        'service_id' => $service->id,
        'service_form_version_id' => $service->latestFormVersion()->id,
        'answers' => [],
        'submitted_at' => now(),
    ]);
    $quotations = app(Quotations::class);
    $quotation = $quotations->create($request, $counselor, [
        'currency' => 'BDT',
        'lines' => [['description' => 'Video', 'quantity' => 1, 'unit_price' => 10000]],
        'payment_terms' => [['label' => 'Advance', 'percent' => 100]],
    ]);
    $quotations->send($quotation, $counselor);
    $order = $quotations->approve($quotation->refresh(), $client, null, null);
    $this->invoice = $order->invoices()->first();
    app(Invoices::class)->issue($this->invoice, now()->addDays(10));
    Mail::fake();
});

function runReminders(): void
{
    test()->artisan('invoices:send-reminders')->assertSuccessful();
}

it('does nothing until three days before the due date', function () {
    $this->travel(6)->days(); // 4 days before

    runReminders();

    Mail::assertNothingQueued();
});

it('reminds three days before the due date', function () {
    $this->travel(7)->days();

    runReminders();

    $mail = remindersTo('client@green.test');
    expect($mail)->toHaveCount(1)
        ->and($mail[0]->subjectLine)->toBe("Invoice {$this->invoice->refresh()->reference} is due in 3 days")
        ->and($mail[0]->actionUrl)->toBe(route('invoices.show', $this->invoice))
        ->and(remindersTo('accounts@opticore.test'))->toHaveCount(0);
});

it('reminds on the due date, and three and seven days after', function () {
    $subjects = [];
    $base = now()->startOfDay();

    foreach ([10 => 'is due today', 13 => 'is 3 days overdue', 17 => 'is 7 days overdue'] as $day => $text) {
        Mail::fake();
        $this->travelTo($base->copy()->addDays($day)->addHours(9));
        runReminders();
        $subjects[] = remindersTo('client@green.test')[0]->subjectLine ?? null;
        expect($subjects[array_key_last($subjects)])->toContain($text);
    }

    expect($subjects)->toHaveCount(3);
});

it('sends each reminder only once, even if the command runs again', function () {
    $this->travel(10)->days();

    runReminders();
    runReminders();
    runReminders();

    expect(remindersTo('client@green.test'))->toHaveCount(1);
});

it('also tells accounts a week after the due date, and only then', function () {
    $this->travel(13)->days();
    runReminders();
    expect(remindersTo('accounts@opticore.test'))->toHaveCount(0);

    $this->travel(4)->days();
    runReminders();

    $mail = remindersTo('accounts@opticore.test');
    expect($mail)->toHaveCount(1)
        ->and($mail[0]->subjectLine)->toContain('Overdue: invoice')
        ->and($mail[0]->actionUrl)->toBe(route('admin.invoices.show', $this->invoice));
});

it('after missed days sends only the latest reminder, not a burst', function () {
    $this->travel(15)->days(); // five days overdue, nothing sent before

    runReminders();

    $mail = remindersTo('client@green.test');
    expect($mail)->toHaveCount(1)
        ->and($mail[0]->subjectLine)->toContain('5 days overdue');

    $rows = DB::table('invoice_reminders')->where('invoice_id', $this->invoice->id)->pluck('sent', 'kind')->map(fn ($v) => (bool) $v)->all();
    expect($rows)->toBe(['before_3' => false, 'due' => false, 'after_3' => true]);

    runReminders();
    expect(remindersTo('client@green.test'))->toHaveCount(1);

    $this->travel(2)->days(); // seven days overdue
    runReminders();
    expect(remindersTo('client@green.test'))->toHaveCount(2);
});

it('uses the amount still owed on a part-paid invoice', function () {
    app(Invoices::class)->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '4000'], $this->accounts);
    $this->travel(10)->days();

    runReminders();

    expect(remindersTo('client@green.test')[0]->lines[0])->toContain('7500.00 BDT');
});

it('sends nothing for paid, draft or cancelled invoices', function () {
    app(Invoices::class)->recordPayment($this->invoice, ['method' => 'cash', 'amount' => '11500'], $this->accounts);
    $this->travel(20)->days();

    runReminders();

    Mail::assertNothingQueued();
    expect(DB::table('invoice_reminders')->count())->toBe(0);
});

it('does not remind about an invoice that was cancelled or never issued', function () {
    $draftOrder = $this->invoice->serviceOrder;
    $draft = Invoice::withoutGlobalScopes()->create([
        'company_id' => $this->invoice->company_id, 'service_order_id' => $draftOrder->id, 'position' => 2,
        'label' => 'Later', 'currency' => 'BDT', 'percent' => 0, 'amount' => '1.00', 'vat_amount' => '0.00', 'status' => 'draft',
    ]);
    $this->invoice->update(['status' => 'void']);
    $this->travel(30)->days();

    runReminders();

    Mail::assertNothingQueued();
    expect($draft->exists)->toBeTrue();
});

it('is on the daily schedule at 9 am Dhaka time', function () {
    $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains($e->command, 'invoices:send-reminders'));

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe('0 9 * * *')
        ->and((string) $event->timezone)->toBe('Asia/Dhaka');
});
