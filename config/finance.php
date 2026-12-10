<?php

return [
    // An expense above this amount (BDT) needs a receipt (FIN-08).
    'receipt_required_over' => (int) env('FINANCE_RECEIPT_REQUIRED_OVER', 1000),
];
