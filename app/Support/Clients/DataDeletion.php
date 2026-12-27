<?php

namespace App\Support\Clients;

use App\Models\Admin;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Client requests to have their personal data removed (AUD-12). A Super Admin
 * decides. Anonymising keeps orders, invoices and payments, which the agency
 * must keep, and takes the person out of them.
 */
class DataDeletion
{
    public function request(User $user, ?string $reason): void
    {
        if (DB::table('data_deletion_requests')->where('user_id', $user->id)->where('status', 'pending')->exists()) {
            throw ValidationException::withMessages(['request' => 'You have already asked. We will answer soon.']);
        }

        DB::table('data_deletion_requests')->insert(['user_id' => $user->id, 'reason' => $reason, 'status' => 'pending', 'created_at' => now(), 'updated_at' => now()]);

        Admin::query()->whereNull('disabled_at')->where(fn ($q) => $q->where('is_super_admin', true)->orWhere('full_access', true))->get()
            ->each(fn (Admin $a) => app(OrderNotifications::class)->toStaff($a, "{$user->name} asked to have their data deleted", 'A data deletion request', ['A client asked us to remove their personal data. Please decide.'], 'Open requests', url('/admin/clients/deletion-requests')));
    }

    public function anonymise(int $requestId, Admin $by): void
    {
        if (! ($by->is_super_admin || $by->full_access)) {
            throw ValidationException::withMessages(['request' => 'Only a Super Admin can decide this.']);
        }

        $row = DB::table('data_deletion_requests')->where('id', $requestId)->where('status', 'pending')->first();
        $user = $row === null ? null : User::withTrashed()->find($row->user_id);

        if ($user === null) {
            throw ValidationException::withMessages(['request' => 'That request is not waiting.']);
        }

        DB::transaction(function () use ($user, $requestId, $by): void {
            $user->forceFill([
                'name' => "Former client {$user->id}",
                'email' => "anonymised-{$user->id}@deleted.invalid",
                'original_email' => null,
                'username' => null,
                'phone_number' => null,
                'address' => null,
                'country' => null,
                'avatar' => null,
                'google_id' => null,
                'facebook_id' => null,
                'password' => Hash::make(Str::random(40)),
                'remember_token' => null,
            ])->save();

            // Signed-in sessions and tokens end here.
            DB::table('sessions')->where('user_id', $user->id)->delete();
            $user->tokens()->delete();
            $user->trashed() || $user->delete();

            DB::table('data_deletion_requests')->where('id', $requestId)->update(['status' => 'done', 'decided_by_name' => $by->name, 'decided_at' => now(), 'updated_at' => now()]);
        });
    }

    public function refuse(int $requestId, string $note, Admin $by): void
    {
        // As with anonymising: only a Super Admin decides a deletion request.
        if (! ($by->is_super_admin || $by->full_access)) {
            throw ValidationException::withMessages(['request' => 'Only a Super Admin can decide this.']);
        }

        $row = DB::table('data_deletion_requests')->where('id', $requestId)->where('status', 'pending')->first();

        if ($row === null) {
            return;
        }

        DB::table('data_deletion_requests')->where('id', $requestId)
            ->update(['status' => 'refused', 'decision_note' => $note, 'decided_by_name' => $by->name, 'decided_at' => now(), 'updated_at' => now()]);

        // The client is told the answer and why.
        $user = User::withTrashed()->find($row->user_id);

        if ($user instanceof User) {
            rescue(fn () => app(OrderNotifications::class)->toPerson(
                (string) $user->email, (string) $user->name, 'About your data deletion request', 'Your request was not approved',
                ['We looked at your request to delete your data and could not approve it.', "Reason: {$note}", 'If you have questions, reply to us or contact our support.'],
                'Open my profile', url('/profile'),
            ));
        }
    }
}
