<?php

/*
| Rules for the 6-digit email verification code (Tier 1 CLI-07 and CLI-08).
| The defaults are the agreed values; they are read from here until an admin
| settings screen exists.
*/
return [
    'length' => (int) env('EMAIL_CODE_LENGTH', 6),
    'ttl_minutes' => (int) env('EMAIL_CODE_TTL_MINUTES', 10),
    'max_attempts' => (int) env('EMAIL_CODE_MAX_ATTEMPTS', 5),
    'resend_seconds' => (int) env('EMAIL_CODE_RESEND_SECONDS', 60),
];
