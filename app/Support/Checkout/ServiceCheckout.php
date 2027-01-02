<?php

namespace App\Support\Checkout;

use App\Models\CheckoutMetadata;
use App\Models\Service;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

/**
 * What buying one service of a sub category (CMS: Services) needs, in one place: finding the service, its price, the checkout
 * address, and the pending order and transaction records that both the SSLCommerz button and Google Pay create. The prices
 * are in BDT (taka) and are never taken from the browser; a customer who pays in USD is charged the price divided by the rate.
 */
class ServiceCheckout
{
    /**
     * A service that can be paid for: active, not Custom (a Custom service has no price), with a price, in an active category.
     */
    public static function payable(string $serviceId): ?Service
    {
        $service = Service::query()
            ->with(['subCategory', 'category'])
            ->where('is_active', true)
            ->where('is_custom', false)
            ->find($serviceId);

        if ($service === null || $service->subCategory === null || $service->category === null || ! $service->category->is_active) {
            return null;
        }

        return self::bdt($service) > 0 ? $service : null;
    }

    /** The price in BDT, from the CMS (the digits of the price field: "500" and "৳500" are both 500). */
    public static function bdt(Service $service): float
    {
        // only a plain amount is charged ("120", "৳1,200.50"): "50-80" or text must never turn into some other sum
        $amount = str_replace([',', '৳', ' '], '', (string) $service->price);

        return preg_match('/^\d+(\.\d+)?$/', $amount) === 1 ? (float) $amount : 0.0;
    }

    /** The checkout page of a service: /services/{category}/{sub category}/{service}/checkout. */
    public static function checkoutUrl(Service $service): string
    {
        return '/services/'.$service->category->slug.'/'.$service->subCategory->slug.'/'.$service->slug.'/checkout';
    }

    /** What staff and the invoice read: the sub category and the service, "Logo — Advanced". */
    public static function label(Service $service): string
    {
        return $service->subCategory->name.' — '.$service->name;
    }

    /**
     * BDT per one US dollar, at the cached rate (the same cache as the old checkout page), or null when the rate is unknown.
     * A page shows the price on a public page too, so a rate service that is down must not hold it up: the answer is waited
     * for a few seconds at most, and a failure is remembered for five minutes before asking again.
     */
    public static function bdtRate(): ?float
    {
        if (Cache::has('exchange_rate_usd_bdt_failed')) {
            return null;
        }

        $rate = Cache::remember('exchange_rate_usd_bdt', now()->addHours(6), function () {
            try {
                $response = Http::connectTimeout(3)->timeout(5)->get('https://v6.exchangerate-api.com/v6/'.config('services.exchangerate.key').'/pair/USD/BDT');
            } catch (ConnectionException) {
                return null;
            }

            return $response->json('conversion_rate');
        });

        if ($rate === null) {
            Cache::put('exchange_rate_usd_bdt_failed', true, now()->addMinutes(5));

            return null;
        }

        return (float) $rate;
    }

    /**
     * The amount to charge in the chosen currency, as the string the gateway takes: the BDT price exactly, or in USD that
     * price divided by the rate (two decimals). Null when USD is asked for and there is no rate.
     */
    public static function amount(float $bdt, string $currency, ?float $rate): ?string
    {
        if ($currency === 'BDT') {
            return number_format($bdt, 2, '.', '');
        }

        return $rate === null || $rate <= 0 ? null : number_format($bdt / $rate, 2, '.', '');
    }

    /** The order and the transaction in their "pending" state, with the service that is being bought. */
    public static function createPending(string $tranId, User $user, Service $service, string $amount, string $currency): void
    {
        $categorySlug = $service->category->slug;
        $subcategoryId = $service->sub_category_id;

        DB::table('orders')
            ->where('transaction_id', $tranId)
            ->updateOrInsert([
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone_number,
                'amount' => $amount,
                'status' => 'Pending',
                'address' => $user->address,
                'transaction_id' => $tranId,
                'currency' => $currency,
                'category' => $categorySlug,
                'subcategory_id' => $subcategoryId,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

        Transaction::create([
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone_number,
            'address' => $user->address,
            'category' => $categorySlug,
            'subcategory_id' => $subcategoryId,
            'service_id' => $service->id,
            'service_name' => self::label($service),
            'checkout_url' => self::checkoutUrl($service),
            'transaction_id' => $tranId,
            'amount' => $amount,
            'currency' => $currency,
            'status' => 'Pending',
        ]);
    }

    /** Link the customer's notes and the files they uploaded on the checkout page to the transaction. */
    public static function storeMetadata(string $transactionId, int $userId, ?string $notes, ?string $uploadToken): void
    {
        if ($uploadToken) {
            CheckoutMetadata::where('upload_token', $uploadToken)
                ->where('user_id', $userId)
                ->update(['transaction_id' => $transactionId, 'notes' => $notes ?: null]);

            return;
        }

        if ($notes) {
            CheckoutMetadata::create(['transaction_id' => $transactionId, 'user_id' => $userId, 'notes' => $notes]);
        }
    }

    /** A charge that failed before completing: the records say so, and the temporary files go. */
    public static function markFailed(string $tranId): void
    {
        DB::table('orders')->where('transaction_id', $tranId)->update(['status' => 'Failed']);
        Transaction::where('transaction_id', $tranId)->update(['status' => 'Failed']);

        $metadata = CheckoutMetadata::where('transaction_id', $tranId)->first();

        if ($metadata === null) {
            return;
        }

        foreach ((array) $metadata->attachment_paths as $file) {
            if ($path = data_get($file, 'path')) {
                Storage::disk('local')->delete($path);
            }
        }

        $metadata->delete();
    }
}
