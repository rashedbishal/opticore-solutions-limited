<?php

return [
    // ATT-13: pay for a day worked on an off day or holiday, as a share of a normal day.
    // 0 means it is only recorded. Changed on the agency settings screen.
    'off_day_pay_percent' => (int) env('ATTENDANCE_OFF_DAY_PAY_PERCENT', 0),
];
