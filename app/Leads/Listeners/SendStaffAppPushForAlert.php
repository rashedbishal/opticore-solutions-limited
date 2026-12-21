<?php

namespace App\Leads\Listeners;

use App\Leads\Support\LeadNotificationPresenter;
use App\Models\Admin;
use App\Support\StaffApp\StaffAppPush;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Notifications\Events\NotificationSent;

/**
 * Every alert that lands in an admin's bell (new lead, assignments, meeting,
 * follow-up and task reminders, missed calls, ...) is also sent to their
 * staff-app phone, worded exactly like the bell. A push problem never stops
 * the alert itself.
 */
class SendStaffAppPushForAlert
{
    public function __construct(private readonly LeadNotificationPresenter $presenter) {}

    public function handle(NotificationSent $event): void
    {
        if ($event->channel !== 'database' || ! $event->notifiable instanceof Admin || ! $event->response instanceof DatabaseNotification) {
            return;
        }

        $admin = $event->notifiable;
        $notification = $event->response;

        rescue(function () use ($admin, $notification): void {
            $shown = $this->presenter->present($notification, $admin);

            StaffAppPush::toAdmins([(int) $admin->getKey()], $shown['title'], $shown['message'], $shown['url'] ?? '/admin');
        });
    }
}
