<?php

return [
    // COM-12: shown to clients in the chat window (24-hour clock, Dhaka time).
    // Change both on the agency settings screen.
    'hours_from' => (int) env('SUPPORT_HOURS_FROM', 10),
    'hours_to' => (int) env('SUPPORT_HOURS_TO', 18),

    // CLI-22: your answer was that clients ask staff instead. This stays 1 (as the
    // site behaves today) until it is changed on the agency settings screen.
    'client_self_delete' => (int) env('CLIENT_SELF_DELETE', 1),

    // COM-11: sent in the client's chat when a counselor is assigned.
    // {counselor} and {client} are filled in.
    'introduction' => 'Hello {client}, I am {counselor} from Opticore Solutions. I will be looking after you. Write here whenever you need anything.',
];
