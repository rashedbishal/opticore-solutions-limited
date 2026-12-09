<?php

/*
| Rules for client order drafts (Tier 1 CAT-12, CAT-14, CAT-15). Read from
| here until an admin settings screen exists.
*/
return [
    // Most unfinished drafts one company may keep open at once.
    'max_open_drafts' => (int) env('ORDER_MAX_OPEN_DRAFTS', 10),

    // A draft expires this many days after it was last saved.
    'draft_expiry_days' => (int) env('ORDER_DRAFT_EXPIRY_DAYS', 30),

    // Days after the last save on which the client is reminded.
    'draft_reminder_days' => [23, 29],
];
