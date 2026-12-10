<?php

return [
    // SEC-11: wrong passwords before a staff account is locked.
    'lock_after' => (int) env('ADMIN_LOCK_AFTER', 5),

    // SEC-09: days before a staff password must be changed (0 = never).
    'password_days' => (int) env('ADMIN_PASSWORD_DAYS', 90),

    // SEC-14: path of the ClamAV scanner, e.g. /usr/bin/clamdscan. Empty = uploads are not scanned.
    'clamav' => env('CLAMAV_PATH'),
];
