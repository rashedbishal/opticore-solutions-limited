<?php

namespace App\Http\Controllers;

use App\Events\OrderCreated;
use App\Library\SslCommerz\SslCommerzNotification;
use App\Models\Category;
use App\Models\Service;
use App\Models\Transaction;
use App\Support\Checkout\ServiceCheckout;
use App\Support\GooglePaySslCommerz;
use App\Support\IdGenerator;
use App\Support\PaymentReturnToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Buying one service of a sub category (CMS: Services) from the /services pages: the checkout page, the SSLCommerz button's
 * start of the payment, Google Pay, and the thank-you page.
 *
 * It stands beside the older SslCommerzPaymentController and GooglePayCheckoutController and does not change them: the gateway's
 * success, fail, cancel and IPN callbacks are the shared ones (they work from the transaction id), a failed or cancelled payment
 * returns to this checkout page (the transaction keeps its address), and a success reaches the thank-you page by way of the profile
 * page (see RedirectPaymentSuccess).
 */
class ServiceCheckoutController extends Controller
{
    /**
     * SSLCommerz's payment widget script. It is loaded from seamless-epay.sslcommerz.com in both test and live mode, as the
     * invest-alliance-builders project does: the sandbox address (sandbox.sslcommerz.com/embed.min.js) no longer serves the
     * file (404), and the widget only opens whatever gateway address our /services/pay-via-ajax answers with, which is the
     * sandbox's while SSLCZ_TESTMODE is on.
     */
    private const EMBED_SCRIPT = 'https://seamless-epay.sslcommerz.com/embed.min.js';

    public function __construct(private readonly GooglePaySslCommerz $googlePay) {}

    /**
     * The checkout page of one service: /services/{category}/{sub category}/{service}/checkout. A guest is sent to log in
     * first by the route's auth middleware and comes back here afterwards.
     */
    public function show(string $category, string $subcategory, string $service): Response|RedirectResponse
    {
        $found = $this->find($category, $subcategory, $service);

        abort_if($found === null, 404);

        // A Custom service has no price: it cannot be paid, it is quoted, so it leads to the contact page
        if ($found->is_custom) {
            return redirect('/old-web/contact');
        }

        $usd = ServiceCheckout::usd($found);

        abort_if(! $found->is_active || $usd <= 0, 404);

        return Inertia::render('ServiceCheckout', [
            'item' => [
                'service_id' => $found->id,
                'service' => $found->name,
                'sub_category' => $found->subCategory->name,
                'category' => $found->category->label,
                'back' => '/services/'.$found->category->slug.'/'.$found->subCategory->slug,
                'price_usd' => $usd,
                'price' => '$'.number_format($usd, 2),
                'delivery' => (string) $found->delivery,
                'features' => $found->features ?? [],
            ],
            'sslEmbedScriptUrl' => self::EMBED_SCRIPT,
        ]);
    }

    /**
     * The embedded SSLCommerz script posts here when Pay Now is pressed. The price is read from the service in the CMS, never from
     * the browser; the rest follows SslCommerzPaymentController::payViaAjax.
     */
    public function payViaAjax(Request $request)
    {
        $user = $request->user();
        $cart = json_decode((string) $request->input('cart_json'));
        $currency = in_array($cart->currency ?? 'USD', ['USD', 'BDT'], true) ? ($cart->currency ?? 'USD') : 'USD';

        $service = ServiceCheckout::payable((string) ($cart->service_id ?? ''));
        abort_if($service === null, 422);

        $usd = ServiceCheckout::usd($service);
        $total = ServiceCheckout::amount($usd, $currency, $currency === 'BDT' ? ServiceCheckout::bdtRate() : null);
        abort_if($total === null, 422);

        $tranId = IdGenerator::transactionId();

        ServiceCheckout::createPending($tranId, $user, $service, $total, $currency);
        ServiceCheckout::storeMetadata($tranId, $user->id, $cart->notes ?? null, $cart->upload_token ?? null);

        OrderCreated::dispatch();

        $post = [
            'total_amount' => $total,
            'currency' => $currency,
            'tran_id' => $tranId,
            'value_c' => PaymentReturnToken::generate($tranId),
            'cus_name' => $user->name,
            'cus_email' => $user->email,
            'cus_add1' => $user->address,
            'cus_add2' => '',
            'cus_city' => '',
            'cus_state' => '',
            'cus_postcode' => '',
            'cus_country' => $user->country,
            'cus_phone' => $user->phone_number,
            'cus_fax' => '',
            'shipping_method' => 'NO',
            'product_name' => 'Service',
            'product_category' => 'Virtual',
            'product_profile' => 'Virtual',
            // (what the shared success and IPN callbacks read)
            'value_a' => $service->category->slug,
            'value_b' => $service->sub_category_id,
            'value_d' => '',
        ];

        // The library answers with the gateway's reply as a JSON string ({"status":"success","data":<payment page address>}): it
        // is sent back as it is, which is what the embedded script reads to open the payment window (the older controller prints it).
        $answer = app(SslCommerzNotification::class)->makePayment($post, 'checkout', 'json');

        return is_array($answer) ? response()->json($answer) : response((string) $answer);
    }

    /** Google Pay: charge the service in BDT through SSLCommerz's merchant-hosted API, as GooglePayCheckoutController does. */
    public function gpayCharge(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'googlepay_token' => ['required', 'string'],
            'service_id' => ['required', 'string', 'max:26'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'upload_token' => ['nullable', 'string', 'max:36'],
        ]);

        $user = $request->user();
        $service = ServiceCheckout::payable($validated['service_id']);
        abort_if($service === null, 422);

        $rate = ServiceCheckout::bdtRate();
        abort_if($rate === null, 422, 'Unable to resolve the current exchange rate.');

        $total = (string) ServiceCheckout::amount(ServiceCheckout::usd($service), 'BDT', $rate);
        $tranId = IdGenerator::transactionId();

        ServiceCheckout::createPending($tranId, $user, $service, $total, 'BDT');
        ServiceCheckout::storeMetadata($tranId, $user->id, $validated['notes'] ?? null, $validated['upload_token'] ?? null);

        OrderCreated::dispatch();

        $initiate = $this->googlePay->initiateTransaction([
            'total_amount' => $total,
            'currency' => 'BDT',
            'tran_id' => $tranId,
            'success_url' => url('/success'),
            'fail_url' => url('/fail'),
            'cancel_url' => url('/cancel'),
            'ipn_url' => url('/ipn'),
            'cus_name' => $user->name,
            'cus_email' => $user->email,
            'cus_add1' => $user->address,
            'cus_city' => '',
            'cus_postcode' => '',
            'cus_country' => $user->country,
            'cus_phone' => $user->phone_number,
            'shipping_method' => 'NO',
            'product_name' => 'Service',
            'product_category' => 'Virtual',
            'product_profile' => 'non-physical-goods',
            'value_a' => $service->category->slug,
            'value_b' => $service->sub_category_id,
            'value_c' => PaymentReturnToken::generate($tranId),
            'enable_cus_googlepay' => 1,
        ]);

        $sessionKey = $initiate['data']['googlepay']['session_key'] ?? null;
        $actionUrl = $initiate['data']['googlepay']['actionurl'] ?? null;

        if (($initiate['APIConnect'] ?? null) !== 'SUCCESS' || ! $sessionKey || ! $actionUrl) {
            ServiceCheckout::markFailed($tranId);

            return response()->json(['status' => 'failed', 'message' => $initiate['failed_reason'] ?? 'Unable to initiate the Google Pay transaction.']);
        }

        $token = $this->googlePay->submitToken($actionUrl, $sessionKey, $validated['googlepay_token']);

        if (($token['status'] ?? null) !== 'SUCCESS') {
            ServiceCheckout::markFailed($tranId);

            return response()->json(['status' => 'failed', 'message' => $token['message'] ?? 'Google Pay payment could not be processed.']);
        }

        return response()->json([
            'status' => 'success',
            'type' => $token['data']['type'] ?? 'regular',
            'html' => $token['data']['data'] ?? null,
            'return_url' => $token['data']['return_url'] ?? null,
        ]);
    }

    /**
     * Where a successful payment ends: the notice the shared success callback leaves for the profile page (the profile address sends
     * it on here, see RedirectPaymentSuccess).
     */
    public function thankYou(Request $request): Response|RedirectResponse
    {
        // the notice from the success callback, or the copy this page kept for a refresh (a normal session key, so the
        // profile address does not hand the customer back here)
        $paid = $request->session()->get('payment_success') ?? $request->session()->get('payment_thanks');

        if (! is_array($paid)) {
            return redirect()->route('profile');
        }

        $request->session()->put('payment_thanks', $paid);

        $transaction = isset($paid['tran_id'])
            ? Transaction::query()->where('transaction_id', $paid['tran_id'])->where('email', Auth::user()?->email)->first()
            : null;

        return Inertia::render('ServiceThankYou', [
            'payment' => [
                'invoice_number' => $paid['invoice_number'] ?? null,
                'amount' => $paid['amount'] ?? null,
                'currency' => $paid['currency'] ?? null,
                'tran_id' => $paid['tran_id'] ?? null,
                'service' => $transaction?->service_name,
            ],
        ]);
    }

    private function find(string $category, string $subcategory, string $service): ?Service
    {
        $categoryId = Category::query()->where('slug', $category)->where('is_active', true)->value('id');

        if ($categoryId === null) {
            return null;
        }

        return Service::query()
            ->with(['subCategory', 'category'])
            ->where('category_id', $categoryId)
            ->where('slug', $service)
            ->whereHas('subCategory', fn ($query) => $query->where('slug', $subcategory))
            ->first();
    }
}
