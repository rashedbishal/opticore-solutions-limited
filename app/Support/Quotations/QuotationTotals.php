<?php

namespace App\Support\Quotations;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/**
 * Quotation arithmetic in exact decimals (never floating point), rounded to
 * two places half up. VAT is added on top of prices, or taken out of them when
 * prices include VAT (Tier 1 QUO-03: the admin chooses).
 */
class QuotationTotals
{
    /**
     * @param  array<int, array{description: string, quantity: numeric-string|int|float, unit_price: numeric-string|int|float}>  $lines
     * @return array{lines: array<int, array<string, string>>, subtotal: string, discount_amount: string, vat_amount: string, total: string}
     */
    public static function calculate(array $lines, string|int|float $discountPercent, string|int|float $vatRate, bool $pricesIncludeVat): array
    {
        $hundred = BigDecimal::of(100);
        $subtotal = BigDecimal::zero();
        $out = [];

        foreach ($lines as $line) {
            $amount = BigDecimal::of((string) $line['quantity'])
                ->multipliedBy(BigDecimal::of((string) $line['unit_price']))
                ->toScale(2, RoundingMode::HalfUp);

            $out[] = [
                'description' => $line['description'],
                'quantity' => (string) BigDecimal::of((string) $line['quantity']),
                'unit_price' => (string) BigDecimal::of((string) $line['unit_price'])->toScale(2, RoundingMode::HalfUp),
                'amount' => (string) $amount,
            ];
            $subtotal = $subtotal->plus($amount);
        }

        $discount = $subtotal->multipliedBy(BigDecimal::of((string) $discountPercent))
            ->dividedBy($hundred, 2, RoundingMode::HalfUp);
        $net = $subtotal->minus($discount);
        $rate = BigDecimal::of((string) $vatRate);

        if ($pricesIncludeVat) {
            $vat = $net->minus($net->dividedBy($hundred->plus($rate)->dividedBy($hundred, 10), 2, RoundingMode::HalfUp));
            $total = $net;
        } else {
            $vat = $net->multipliedBy($rate)->dividedBy($hundred, 2, RoundingMode::HalfUp);
            $total = $net->plus($vat);
        }

        return [
            'lines' => $out,
            'subtotal' => (string) $subtotal->toScale(2),
            'discount_amount' => (string) $discount->toScale(2),
            'vat_amount' => (string) $vat->toScale(2),
            'total' => (string) $total->toScale(2),
        ];
    }
}
