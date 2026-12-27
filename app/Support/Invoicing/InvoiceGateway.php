<?php

namespace App\Support\Invoicing;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Talks to SSLCommerz for invoice payments only. It reads the same store
 * credentials from config/sslcommerz.php but is deliberately separate from
 * app/Library/SslCommerz (the shop checkout), which must not be touched.
 */
class InvoiceGateway
{
    /**
     * Ask SSLCommerz for a payment page. Returns its URL.
     *
     * @param  array<string, string>  $customer  name, email, phone
     */
    public function start(string $tranId, string $amount, string $currency, array $customer, string $productName, ?string $returnToken = null): string
    {
        $base = rtrim((string) config('app.url'), '/');

        $response = Http::asForm()->timeout(20)->post($this->url('make_payment'), [
            'store_id' => config('sslcommerz.apiCredentials.store_id'),
            'store_passwd' => config('sslcommerz.apiCredentials.store_password'),
            'total_amount' => $amount,
            'currency' => $currency,
            'tran_id' => $tranId,
            'success_url' => $base.'/invoice-pay/success',
            'fail_url' => $base.'/invoice-pay/fail',
            'cancel_url' => $base.'/invoice-pay/cancel',
            'ipn_url' => $base.'/invoice-pay/ipn',
            'cus_name' => $customer['name'] ?: 'Client',
            'cus_email' => $customer['email'],
            'cus_add1' => 'Dhaka',
            'cus_city' => 'Dhaka',
            'cus_country' => 'Bangladesh',
            'cus_phone' => $customer['phone'] ?: '01700000000',
            'shipping_method' => 'NO',
            'product_name' => $productName,
            'product_category' => 'Service',
            'product_profile' => 'general',
            // (echoed back unchanged on the return: it proves the browser coming back is the one that started this payment)
            'value_c' => $returnToken ?? '',
        ]);

        $url = $response->json('GatewayPageURL');

        if (! $response->successful() || $response->json('status') !== 'SUCCESS' || ! is_string($url) || $url === '') {
            throw new RuntimeException('The payment page could not be opened: '.($response->json('failedreason') ?? 'no reason given'));
        }

        return $url;
    }

    /**
     * Ask SSLCommerz whether a payment really happened. Returns its answer, or
     * null if it could not be reached.
     *
     * @return array<string, mixed>|null
     */
    public function validate(string $valId): ?array
    {
        $response = Http::timeout(20)->get($this->url('order_validate'), [
            'val_id' => $valId,
            'store_id' => config('sslcommerz.apiCredentials.store_id'),
            'store_passwd' => config('sslcommerz.apiCredentials.store_password'),
            'format' => 'json',
        ]);

        return $response->successful() && is_array($response->json()) ? $response->json() : null;
    }

    private function url(string $key): string
    {
        return rtrim((string) config('sslcommerz.apiDomain'), '/').config("sslcommerz.apiUrl.{$key}");
    }
}
