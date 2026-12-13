<?php

/*
| Project alert timings until an admin settings screen exists (PRJ-21: a Super
| Admin sets the timings; alerts then go out automatically).
*/
return [
    // EXI-05: 1 retires the older Client Workflow for new website purchases.
    'workflow_retired' => (int) env('WORKFLOW_RETIRED', 0),

    // PRJ-11: how often a client we are waiting on is reminded.
    'client_reminder_days' => (int) env('PROJECT_CLIENT_REMINDER_DAYS', 3),

    // ATT-32: used for anyone without their own figure.
    'weekly_capacity_hours' => (int) env('STAFF_WEEKLY_CAPACITY_HOURS', 40),

    // A project manager with this many unfinished projects gets a warning when given another (PRJ-25).
    'pm_capacity' => (int) env('PROJECT_PM_CAPACITY', 8),

    'alerts' => [
        // Remind assignees this many days before a task is due.
        'due_soon_days' => (int) env('PROJECT_ALERT_DUE_SOON_DAYS', 1),
        // Tell the PM and Super Admins when a task is still late after this many days.
        'overdue_escalate_after_days' => (int) env('PROJECT_ALERT_OVERDUE_ESCALATE_DAYS', 3),
        // Higher priority, earlier warnings and quicker escalation (a Super Admin can change these).
        'due_soon_days_high' => (int) env('PROJECT_ALERT_DUE_SOON_DAYS_HIGH', 2),
        'due_soon_days_critical' => (int) env('PROJECT_ALERT_DUE_SOON_DAYS_CRITICAL', 3),
        'overdue_escalate_after_days_high' => (int) env('PROJECT_ALERT_OVERDUE_ESCALATE_DAYS_HIGH', 1),
        'overdue_escalate_after_days_critical' => (int) env('PROJECT_ALERT_OVERDUE_ESCALATE_DAYS_CRITICAL', 0),
        // Nudge the Team Leader when a sub-project has waited this many days for approval...
        'approval_reminder_days' => (int) env('PROJECT_ALERT_APPROVAL_REMINDER_DAYS', 2),
        // ...and tell the Super Admins after this many.
        'approval_escalate_days' => (int) env('PROJECT_ALERT_APPROVAL_ESCALATE_DAYS', 5),
    ],
];
