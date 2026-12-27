<?php

namespace App\Console\Commands;

use App\Models\Project;
use App\Models\User;
use App\Support\AgencySettings;
use App\Support\Orders\OrderNotifications;
use App\Support\Projects\ProjectRoom;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('projects:remind-clients')]
#[Description('Remind clients of projects that are waiting for them. Reminders only; nothing else happens (PRJ-11).')]
class RemindClientsToReply extends Command
{
    public function handle(OrderNotifications $notifications, ProjectRoom $room): int
    {
        $every = max(1, AgencySettings::int('projects.client_reminder_days'));

        Project::withoutGlobalScopes()->whereNotNull('waiting_on_client_since')
            ->where(fn ($q) => $q->whereNull('client_reminded_on')->orWhere('client_reminded_on', '<=', now()->subDays($every)->toDateString()))
            ->get()->each(function (Project $project) use ($notifications, $room): void {
                // (a project made from an order has no room members yet: the company's people are added first)
                $room->ensureClientMembers($project->id);
                $ids = DB::table('project_room_members')->where('project_id', $project->id)->whereNotNull('user_id')->pluck('user_id');

                if ($ids->isEmpty()) {
                    return; // nobody to remind: not written down as reminded either
                }

                User::query()->whereIn('id', $ids)->get()->each(fn (User $u) => $notifications->toPerson(
                    $u->email, $u->name, "We are waiting for you on {$project->reference}", 'We need something from you',
                    [$project->waiting_for ?: "Work on {$project->name} is waiting for your reply."], 'Open my project', route('projects.show', $project->id),
                ));

                $project->forceFill(['client_reminded_on' => now()->toDateString()])->saveQuietly();
            });

        return self::SUCCESS;
    }
}
