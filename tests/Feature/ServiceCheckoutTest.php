<?php

use App\Library\SslCommerz\SslCommerzNotification;
use App\Models\Category;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

/** A category with a sub category "Logo" and its services: Basic 500, Advanced 900, a Custom one, and one that is switched off. */
function checkoutServices(): array
{
    $category = Category::factory()->create(['slug' => 'video-motion', 'label' => 'Video & Motion', 'is_active' => true]);
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'video-motion', 'name' => 'Logo', 'slug' => 'logo']);
    $make = fn (string $name, array $extra = []) => Service::create([
        'category_id' => $category->id, 'sub_category_id' => $sub->id, 'name' => $name, 'slug' => 'logo-'.strtolower($name),
        'is_active' => true, 'sort_order' => 1, ...$extra,
    ]);

    return [
        $category, $sub,
        'basic' => $make('Basic', ['price' => '500', 'delivery' => '3 days', 'features' => ['One concept']]),
        'advanced' => $make('Advanced', ['price' => '৳900']),
        'custom' => $make('Custom', ['is_custom' => true, 'price' => '777']),
        'off' => $make('Hidden', ['price' => '10', 'is_active' => false]),
    ];
}

function checkoutAddress(Service $service): string
{
    return '/services/video-motion/logo/'.$service->slug.'/checkout';
}

function payingCustomer(): User
{
    return User::factory()->create([
        'name' => 'Jane Doe', 'email' => 'jane@example.com', 'address' => '123 Street', 'country' => 'Bangladesh', 'phone_number' => '+8801700000000',
    ]);
}

it('sends a guest to log in first, and brings them back to the checkout', function () {
    $services = checkoutServices();

    $this->get(checkoutAddress($services['basic']))->assertRedirect(route('login'));
    expect(session('url.intended'))->toEndWith(checkoutAddress($services['basic']));
});

it('shows the checkout of a service with the price held in the CMS', function () {
    $services = checkoutServices();

    $this->actingAs(payingCustomer())
        ->get(checkoutAddress($services['advanced']))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('ServiceCheckout')
            ->where('item.service_id', $services['advanced']->id)
            ->where('item.service', 'Advanced')
            ->where('item.sub_category', 'Logo')
            ->where('item.price_bdt', 900)          // ("৳900" is 900: the price is in taka)
            ->where('item.back', '/services/video-motion/logo')
            ->has('sslEmbedScriptUrl'));
});

it('sends a Custom service to the contact page, and refuses one that is off, unknown or free', function () {
    $services = checkoutServices();
    $free = Service::create(['category_id' => $services[0]->id, 'sub_category_id' => $services[1]->id, 'name' => 'Free', 'slug' => 'logo-free', 'price' => '0', 'is_active' => true]);
    $customer = payingCustomer();

    $this->actingAs($customer)->get(checkoutAddress($services['custom']))->assertRedirect('/contact');
    $this->actingAs($customer)->get(checkoutAddress($services['off']))->assertNotFound();
    $this->actingAs($customer)->get(checkoutAddress($free))->assertNotFound();
    $this->actingAs($customer)->get('/services/video-motion/logo/logo-nothing/checkout')->assertNotFound();
    $this->actingAs($customer)->get('/services/video-motion/other/logo-basic/checkout')->assertNotFound();
});

it('starts the SSLCommerz payment for the service price held in the CMS, never the one the browser sends', function () {
    $services = checkoutServices();
    $sent = null;
    $this->mock(SslCommerzNotification::class, function ($mock) use (&$sent) {
        $mock->shouldReceive('makePayment')->once()->andReturnUsing(function (array $post) use (&$sent) {
            $sent = $post;

            return '{"status":"success","data":"https://gateway.test/pay"}';
        });
    });

    $customer = payingCustomer();
    Cache::forget('exchange_rate_usd_bdt');
    Cache::forget('exchange_rate_usd_bdt_failed');
    Http::fake(['v6.exchangerate-api.com/*' => Http::response(['conversion_rate' => '125'])]);

    $response = $this->actingAs($customer)
        ->post(route('services.pay'), ['cart_json' => json_encode([
            'currency' => 'USD', 'service_id' => $services['basic']->id, 'price' => '1', 'amount' => 1, 'notes' => 'Make it blue',
        ])])
        ->assertSuccessful();

    // the gateway's reply is passed on as it is: it is what the embedded script reads to open the payment window
    expect($response->getContent())->toBe('{"status":"success","data":"https://gateway.test/pay"}');

    // (500 taka at 125 taka to the dollar)
    expect($sent['total_amount'])->toBe('4.00')
        ->and($sent['currency'])->toBe('USD')
        ->and($sent['cus_email'])->toBe('jane@example.com')
        ->and($sent['value_a'])->toBe('video-motion')
        ->and($sent['value_b'])->toBe($services[1]->id);

    $transaction = Transaction::query()->where('transaction_id', $sent['tran_id'])->firstOrFail();

    expect($transaction->status)->toBe('Pending')
        ->and($transaction->service_id)->toBe($services['basic']->id)
        ->and($transaction->service_name)->toBe('Logo — Basic')
        ->and($transaction->subcategory_id)->toBe($services[1]->id)
        ->and($transaction->checkout_url)->toBe(checkoutAddress($services['basic']));
    expect(DB::table('orders')->where('transaction_id', $sent['tran_id'])->value('status'))->toBe('Pending');
    $this->assertDatabaseHas('checkout_metadata', ['transaction_id' => $sent['tran_id'], 'notes' => 'Make it blue']);
});

it('charges exactly the taka price, with no exchange rate, when the customer pays in taka', function () {
    $services = checkoutServices();
    Http::fake();
    $sent = null;
    $this->mock(SslCommerzNotification::class, function ($mock) use (&$sent) {
        $mock->shouldReceive('makePayment')->once()->andReturnUsing(function (array $post) use (&$sent) {
            $sent = $post;

            return [];
        });
    });

    $this->actingAs(payingCustomer())
        ->post(route('services.pay'), ['cart_json' => json_encode(['currency' => 'BDT', 'service_id' => $services['advanced']->id])])
        ->assertSuccessful();

    expect($sent['total_amount'])->toBe('900.00')
        ->and($sent['currency'])->toBe('BDT');
    Http::assertNothingSent();
});

it('pays in taka when the customer names no currency, and refuses dollars when there is no rate', function () {
    $services = checkoutServices();
    $sent = null;
    $this->mock(SslCommerzNotification::class, function ($mock) use (&$sent) {
        $mock->shouldReceive('makePayment')->once()->andReturnUsing(function (array $post) use (&$sent) {
            $sent = $post;

            return [];
        });
    });
    $customer = payingCustomer();

    $this->actingAs($customer)->post(route('services.pay'), ['cart_json' => json_encode(['service_id' => $services['basic']->id])])->assertSuccessful();
    expect($sent['total_amount'])->toBe('500.00')->and($sent['currency'])->toBe('BDT');

    Cache::forget('exchange_rate_usd_bdt');
    Cache::forget('exchange_rate_usd_bdt_failed');
    Http::fake(['v6.exchangerate-api.com/*' => Http::response([], 500)]);
    $this->actingAs($customer)->post(route('services.pay'), ['cart_json' => json_encode(['currency' => 'USD', 'service_id' => $services['basic']->id])])->assertStatus(422);
});

it('will not start a payment for a Custom, hidden or unknown service, or for a guest', function () {
    $services = checkoutServices();
    $this->mock(SslCommerzNotification::class, fn ($mock) => $mock->shouldReceive('makePayment')->never());
    $customer = payingCustomer();

    foreach ([$services['custom']->id, $services['off']->id, 'does-not-exist', ''] as $id) {
        $this->actingAs($customer)->post(route('services.pay'), ['cart_json' => json_encode(['currency' => 'USD', 'service_id' => $id])])->assertStatus(422);
    }

    auth()->logout();
    $this->post(route('services.pay'), ['cart_json' => json_encode(['service_id' => $services['basic']->id])])->assertRedirect(route('login'));
    expect(Transaction::count())->toBe(0);
});

it('charges a service through Google Pay in taka and records what was bought', function () {
    $services = checkoutServices();
    config(['sslcommerz_googlepay.base_url' => 'https://sandbox.sslcommerz.com']);
    Http::fake([
        'https://sandbox.sslcommerz.com/api/v1/merchant-hosted-payment' => Http::response(['APIConnect' => 'SUCCESS', 'data' => ['googlepay' => [
            'session_key' => 'abc', 'actionurl' => 'https://epay.sslcommerz.com/gpay-action-token',
        ]]]),
        'https://epay.sslcommerz.com/gpay-action-token' => Http::response(['status' => 'SUCCESS', 'data' => ['type' => 'regular', 'return_url' => 'https://merchant.example.com/success']]),
    ]);

    $customer = payingCustomer();

    $this->actingAs($customer)
        ->postJson(route('services.gpay.charge'), ['googlepay_token' => 'token', 'service_id' => $services['basic']->id])
        ->assertOk()
        ->assertJson(['status' => 'success', 'type' => 'regular']);

    $transaction = Transaction::query()->firstOrFail();

    expect($transaction->currency)->toBe('BDT')
        ->and($transaction->amount)->toBe('500.00')
        ->and($transaction->service_id)->toBe($services['basic']->id)
        ->and($transaction->service_name)->toBe('Logo — Basic');

    $this->actingAs($customer)->postJson(route('services.gpay.charge'), ['googlepay_token' => 'token', 'service_id' => $services['custom']->id])->assertStatus(422);
});

it('hands the profile page on to the thank-you page after a payment', function () {
    $customer = payingCustomer();
    $customer->forceFill(['email_verified_at' => now()])->save();
    $paid = ['invoice_number' => 'INV-1', 'amount' => '500', 'currency' => 'USD', 'tran_id' => 'TRX-9'];

    $this->actingAs($customer)->withSession(['payment_success' => $paid])->get(route('profile'))->assertRedirect('/services/thank-you');
});

it('leaves the profile page alone when there is no payment notice', function () {
    $customer = payingCustomer();
    $customer->forceFill(['email_verified_at' => now()])->save();

    $this->actingAs($customer)->get(route('profile'))->assertSuccessful();
});

it('shows the thank-you page with the invoice and the service, and keeps it for a refresh', function () {
    $services = checkoutServices();
    $customer = payingCustomer();
    Transaction::create([
        'name' => 'Jane Doe', 'email' => 'jane@example.com', 'transaction_id' => 'TRX-9', 'amount' => '500', 'currency' => 'USD', 'status' => 'Processing',
        'service_id' => $services['basic']->id, 'service_name' => 'Logo — Basic', 'checkout_url' => checkoutAddress($services['basic']),
    ]);
    $paid = ['invoice_number' => 'INV-1', 'amount' => '500', 'currency' => 'USD', 'tran_id' => 'TRX-9'];

    $this->actingAs($customer)->withSession(['payment_success' => $paid])->get('/services/thank-you')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('ServiceThankYou')
            ->where('payment.invoice_number', 'INV-1')
            ->where('payment.service', 'Logo — Basic'));

    // a refresh (the notice is gone, the copy is kept) still shows it, and the profile link is not sent back
    $this->actingAs($customer)->get('/services/thank-you')->assertSuccessful()->assertInertia(fn (Assert $page) => $page->component('ServiceThankYou'));
    $this->actingAs($customer)->get('/services/thank-you')->assertSuccessful();

    // with nothing to show (no notice, no copy) it goes to the profile
    $this->flushSession();
    $this->actingAs($customer)->get('/services/thank-you')->assertRedirect(route('profile'));
});
