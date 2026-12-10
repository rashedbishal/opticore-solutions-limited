<?php

return [
    // An expense above this amount (BDT) needs a receipt (FIN-08).
    'receipt_required_over' => (int) env('FINANCE_RECEIPT_REQUIRED_OVER', 1000),

    // Month the financial year starts in, 1 to 12 (FIN-05): January; an admin can change it on the agency settings screen.
    'year_starts_month' => (int) env('FINANCE_YEAR_STARTS_MONTH', 1),
];
