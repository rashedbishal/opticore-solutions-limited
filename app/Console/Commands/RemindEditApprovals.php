<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Models\EditPermission;
use App\Support\Orders\OrderNotifications;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('security:remind-edit-approvals')]
#[Description('Remind Super Admins of changes waiting for their approval.')]
class RemindEditApprovals extends Command
{
    public function handle(OrderNotifications $notifications): int
    {
        foreach (EditPermission::query()->where('status', 'pending')->where('created_at', '<', now()->subDay())->get() as $waiting) {
            $previous = Admin::find($waiting->previous_admin_id);

            if ($previous !== null) {
                $notifications->toStaff($previous, 'A change is still waiting for your approval', 'Still waiting', [$waiting->summary], 'Decide', url('/screen/edit-approvals'));
            }
        }

        return self::SUCCESS;
    }
}
