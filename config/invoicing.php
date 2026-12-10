<?php

/*
| Invoice defaults until an admin settings screen exists (Tier 1 BIL-02, BIL-05,
| BIL-06, BIL-14).
*/
return [
    // Days after issuing that an invoice falls due, unless staff pick a date.
    'default_due_days' => (int) env('INVOICE_DUE_DAYS', 7),

    // Reminders, as days relative to the due date (negative = before it).
    // Each is sent once. Defaults: 3 days before, on the day, 3 and 7 days after.
    'reminders' => [
        'before_3' => -3,
        'due' => 0,
        'after_3' => 3,
        'after_7' => 7,
    ],

    // A credit note above this needs approval (BIL-12).
    'credit_approval_over' => (int) env('INVOICE_CREDIT_APPROVAL_OVER', 5000),

    // QUO-04: the government layout is chosen on the agency settings screen.
    'use_mushak' => (int) env('INVOICE_USE_MUSHAK', 0),
    // The agency's tax registration number, printed on Mushak invoices.
    'seller_bin' => env('INVOICE_SELLER_BIN'),

    // No late fees (Tier 1 BIL-14 A).
    'late_fee_percent' => 0,
];
