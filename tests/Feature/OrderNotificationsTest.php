<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\Scopes\CompanyScope;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use App\Support\Quotations\Quotations;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

function actAsAdmin($test, Admin $admin)
{
    $test->flushSession();

    return $test->actingAs($admin, 'admin');
}

function mailsTo(string $email): array
{
    return Mail::queued(OrderFlowMail::class, fn (OrderFlowMail $mail) => $mail->hasTo($email))->values()->all();
}

beforeEach(function () {
    Mail::fake();
    $this->company = Company::factory()->create(['name' => 'Green Homes Ltd']);
    $this->client = User::factory()->create(['email' => 'client@green.test']);
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create(['name' => 'Sadia', 'email' => 'sadia@opticore.test']);
    $this->other = Admin::factory()->withPermissions(['order-requests'])->create(['name' => 'Rafi', 'email' => 'rafi@opticore.test']);
    $this->blogger = Admin::factory()->withPermissions(['blogs'])->create(['name' => 'Blogger', 'email' => 'blogger@opticore.test']);
    $this->superAdmin = Admin::factory()->fullAccess()->create(['name' => 'Super', 'email' => 'super@opticore.test']);
    $this->service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => 'video-editing']);
    $this->service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 0]);
    $this->service->publishForm();
});

function submitDraft($test, bool $quick = false): OrderRequest
{
    $draft = OrderDraft::withoutGlobalScopes()->create([
        'company_id' => $test->company->id,
        'service_id' => $test->service->id,
        'service_form_version_id' => $test->service->latestFormVersion()->id,
        'answers' => ['brief' => 'Launch reel'],
        'last_saved_at' => now(),
        'expires_at' => now()->addDays(30),
    ]);

    $test->actingAs($test->client, 'web')->post(route('order-drafts.submit', $draft), ['quick_response' => $quick])->assertRedirect();

    return OrderRequest::withoutGlobalScopes()->firstOrFail();
}

function quotationFor($test, OrderRequest $request, array $overrides = []): Quotation
{
    return app(Quotations::class)->create($request, $test->counselor, array_merge([
        'currency' => 'BDT',
        'lines' => [['description' => 'Video editing', 'quantity' => 20, 'unit_price' => 25]],
    ], $overrides));
}

it('tells every counselor about a new request and confirms it to the client', function () {
    $request = submitDraft($this);

    expect(mailsTo('sadia@opticore.test'))->toHaveCount(1)
        ->and(mailsTo('rafi@opticore.test'))->toHaveCount(1)
        ->and(mailsTo('super@opticore.test'))->toHaveCount(1) // full access can act as a counselor too
        ->and(mailsTo('blogger@opticore.test'))->toHaveCount(0)
        ->and(mailsTo('client@green.test'))->toHaveCount(1);

    $counselorMail = mailsTo('sadia@opticore.test')[0];
    $clientMail = mailsTo('client@green.test')[0];

    expect($counselorMail->subjectLine)->toBe("New order request {$request->reference}")
        ->and($counselorMail->actionUrl)->toBe(route('admin.order-requests.show', $request))
        ->and($clientMail->subjectLine)->toBe("We received your request {$request->reference}")
        ->and($clientMail->actionUrl)->toBe(route('order-requests.show', $request));
});

it('marks a quick response in the counselor email', function () {
    submitDraft($this, quick: true);

    expect(mailsTo('sadia@opticore.test')[0]->subjectLine)->toContain('(quick response)');
});

it('sends nothing when a draft is refused', function () {
    $draft = OrderDraft::withoutGlobalScopes()->create([
        'company_id' => $this->company->id,
        'service_id' => $this->service->id,
        'service_form_version_id' => $this->service->latestFormVersion()->id,
        'answers' => [],
        'last_saved_at' => now(),
        'expires_at' => now()->addDays(30),
    ]);

    $this->actingAs($this->client, 'web')->post(route('order-drafts.submit', $draft))->assertSessionHasErrors();

    Mail::assertNothingQueued();
});

it('tells the counselor when a request is assigned to them', function () {
    $request = submitDraft($this);
    Mail::fake();

    actAsAdmin($this, $this->superAdmin)->post(route('admin.order-requests.assign', $request), ['admin_id' => $this->other->id]);

    expect(mailsTo('rafi@opticore.test'))->toHaveCount(1)
        ->and(mailsTo('sadia@opticore.test'))->toHaveCount(0)
        ->and(mailsTo('rafi@opticore.test')[0]->subjectLine)->toBe("Request {$request->reference} was assigned to you");
});

it('emails the client when a quotation is sent, but not for a draft', function () {
    $request = submitDraft($this);
    $quotation = quotationFor($this, $request);
    Mail::fake();

    expect(mailsTo('client@green.test'))->toHaveCount(0);

    actAsAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$request, $quotation]));

    $mail = mailsTo('client@green.test');

    expect($mail)->toHaveCount(1)
        ->and($mail[0]->subjectLine)->toBe("Your quotation {$quotation->reference} is ready")
        ->and($mail[0]->actionUrl)->toBe(route('quotations.show', $quotation));
});

it('asks Super Admins to approve a big discount, once, and tells the counselor the result', function () {
    $request = submitDraft($this);
    $quotation = quotationFor($this, $request, ['discount_percent' => 20]);
    Mail::fake();
    $send = route('admin.order-requests.quotations.send', [$request, $quotation]);

    actAsAdmin($this, $this->counselor)->post($send);

    expect(mailsTo('super@opticore.test'))->toHaveCount(1)
        ->and(mailsTo('client@green.test'))->toHaveCount(0)
        ->and(mailsTo('rafi@opticore.test'))->toHaveCount(0);

    // pressing "check approval and send" again must not ask again
    actAsAdmin($this, $this->counselor)->post($send);
    expect(mailsTo('super@opticore.test'))->toHaveCount(1);

    actAsAdmin($this, $this->superAdmin)->post(route('admin.order-requests.quotations.decide', [$request, $quotation]), ['decision' => 'approve', 'comment' => 'ok']);

    $result = mailsTo('sadia@opticore.test');
    expect($result)->toHaveCount(1)
        ->and($result[0]->subjectLine)->toBe("Quotation {$quotation->reference} was approved");

    actAsAdmin($this, $this->counselor)->post($send);
    expect(mailsTo('client@green.test'))->toHaveCount(1);
});

it('tells the counselor when the Super Admin does not approve', function () {
    $request = submitDraft($this);
    $quotation = quotationFor($this, $request, ['discount_percent' => 20]);
    actAsAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$request, $quotation]));
    Mail::fake();

    actAsAdmin($this, $this->superAdmin)->post(route('admin.order-requests.quotations.decide', [$request, $quotation]), ['decision' => 'reject', 'comment' => 'Too much']);

    $mail = mailsTo('sadia@opticore.test');
    expect($mail)->toHaveCount(1)
        ->and($mail[0]->subjectLine)->toBe("Quotation {$quotation->reference} was not approved")
        ->and($mail[0]->lines)->toContain('Comment: Too much');
});

describe('the client decides', function () {
    beforeEach(function () {
        $this->request = submitDraft($this);
        $this->quotation = quotationFor($this, $this->request);
        app(Quotations::class)->send($this->quotation, $this->counselor);
        Mail::fake();
    });

    it('tells the counselor and confirms the order to the client on approval', function () {
        $this->actingAs($this->client, 'web')->post(route('quotations.approve', $this->quotation));

        $order = ServiceOrder::firstOrFail();

        expect(mailsTo('sadia@opticore.test'))->toHaveCount(1)
            ->and(mailsTo('sadia@opticore.test')[0]->subjectLine)->toBe("Quotation {$this->quotation->reference} was approved")
            ->and(mailsTo('client@green.test'))->toHaveCount(1)
            ->and(mailsTo('client@green.test')[0]->subjectLine)->toBe("Order {$order->reference} is confirmed");
    });

    it('tells the counselor when the client declines, with the reason', function () {
        $this->actingAs($this->client, 'web')->post(route('quotations.reject', $this->quotation), ['reason' => 'Too expensive']);

        $mail = mailsTo('sadia@opticore.test');

        expect($mail)->toHaveCount(1)
            ->and($mail[0]->lines)->toContain('Reason: Too expensive')
            ->and(mailsTo('client@green.test'))->toHaveCount(0);
    });

    it('tells the counselor when the client asks for a renewal', function () {
        $this->travel(15)->days();
        app(Quotations::class)->expireOverdue();

        $this->actingAs($this->client, 'web')->post(route('quotations.renew', $this->quotation));

        expect(mailsTo('sadia@opticore.test'))->toHaveCount(1)
            ->and(mailsTo('sadia@opticore.test')[0]->subjectLine)->toBe("Renewal requested for {$this->quotation->reference}");
    });

    it('sends nothing when the client action is refused', function () {
        $this->actingAs($this->client, 'web')->post(route('quotations.renew', $this->quotation))->assertSessionHasErrors('quotation');

        Mail::assertNothingQueued();
    });
});

it('does not break the step when an email cannot be queued, and logs it', function () {
    Log::spy();
    Mail::shouldReceive('to')->andThrow(new RuntimeException('mail server down'));

    $request = submitDraft($this);

    expect($request->exists)->toBeTrue()
        ->and(OrderDraft::withoutGlobalScope(CompanyScope::class)->count())->toBe(0);

    Log::shouldHaveReceived('error')->withArgs(fn ($message) => str_contains($message, 'could not be queued'))->atLeast()->once();
});

it('skips the client email when the company has no login', function () {
    $orphan = Company::factory()->create();
    $request = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-09999',
        'company_id' => $orphan->id,
        'service_id' => $this->service->id,
        'service_form_version_id' => $this->service->latestFormVersion()->id,
        'answers' => ['brief' => 'x'],
        'submitted_at' => now(),
    ]);
    $quotation = quotationFor($this, $request);

    app(OrderNotifications::class)->quotationSent($quotation);

    Mail::assertNothingQueued();
});
