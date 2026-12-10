<?php

/*
| Invoice defaults until an admin settings screen exists (Tier 1 BIL-02, BIL-05,
| BIL-06, BIL-14).
*/
return [
    // Days after issuing that an invoice falls due, unless staff pick a date.
    'default_due_days' => (int) env('INVOICE_DUE_DAYS', 7),

    // No late fees (Tier 1 BIL-14 A).
    'late_fee_percent' => 0,
];
