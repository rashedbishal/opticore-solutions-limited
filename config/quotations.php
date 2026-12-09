<?php

/*
| Defaults for quotations until an admin settings screen exists (decisions:
| Tier 1 QUO-03, QUO-05, QUO-12, QUO-15, QUO-19, Tier 0 QUO-06). Each quotation
| keeps a snapshot of the values it was issued with, so changing a default
| never changes an issued quotation.
*/
return [
    // Currencies a quotation can be written in. Internal accounting is BDT.
    'currencies' => ['BDT', 'USD'],

    // VAT percentage and whether entered prices already include it.
    'vat_rate' => (float) env('QUOTATION_VAT_RATE', 15),
    'prices_include_vat' => (bool) env('QUOTATION_PRICES_INCLUDE_VAT', false),

    // Days a sent quotation stays valid.
    'valid_days' => (int) env('QUOTATION_VALID_DAYS', 14),

    // Above these, the quotation needs a Super Admin's approval before it can be sent.
    'max_discount_percent' => (float) env('QUOTATION_MAX_DISCOUNT_PERCENT', 10),
    'approval_over_amount' => ['BDT' => 500000, 'USD' => 5000],

    // Standard terms printed on every quotation.
    'terms' => 'Payment follows the schedule above. Revisions beyond those agreed are quoted separately. '
        .'Delivery dates start when the first payment and all requested material are received.',
];
