<?php

return [
    // COM-12: shown to clients in the chat window (24-hour clock, Dhaka time).
    // Change both on the agency settings screen.
    'hours_from' => (int) env('SUPPORT_HOURS_FROM', 10),
    'hours_to' => (int) env('SUPPORT_HOURS_TO', 18),

    // COM-11: sent in the client's chat when a counselor is assigned.
    // {counselor} and {client} are filled in.
    'introduction' => 'Hello {client}, I am {counselor} from Opticore Solutions. I will be looking after you. Write here whenever you need anything.',
];
