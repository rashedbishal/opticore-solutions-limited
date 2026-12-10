<?php

return [
    // Days after a result is published that the employee may appeal it, once (PERF-11).
    'appeal_window_days' => (int) env('PERFORMANCE_APPEAL_WINDOW_DAYS', 7),
];
