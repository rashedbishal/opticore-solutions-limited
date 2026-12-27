<?php

return [
    // Job applications (and their résumé files) older than this many months are deleted every day.
    'retention_months' => (int) env('CAREER_RETENTION_MONTHS', 12),

    'statuses' => ['new' => 'New', 'shortlisted' => 'Shortlisted', 'rejected' => 'Rejected'],
];
