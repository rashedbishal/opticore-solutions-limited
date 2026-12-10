<?php

return [
    // AI-01: provider-neutral, Gemini first. Check the model name against
    // Google's current list before switching the assistant on.
    'gemini_model' => env('GEMINI_MODEL', 'gemini-2.5-flash'),

    // Off until a Super Admin turns it on (and the terms tell clients).
    'client_chat_enabled' => (int) env('AI_CLIENT_CHAT_ENABLED', 0),

    // AI-03: replies per calendar month.
    'monthly_reply_cap' => (int) env('AI_MONTHLY_REPLY_CAP', 500),

    // COM-09: a client using one of these words gets a person, not the assistant.
    'handover_words' => ['human', 'person', 'agent', 'someone', 'call me', 'complaint', 'refund'],
];
