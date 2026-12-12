<?php

return [
    // FIN-04: a year can only be closed once the accountant has signed off the chart of accounts and the
    // statements (the mother admin can still close it with a written reason). Changed on the agency settings screen.
    'require_signoff' => (int) env('ACCOUNTING_REQUIRE_SIGNOFF', 0),
];
