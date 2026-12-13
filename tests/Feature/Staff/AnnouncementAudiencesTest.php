<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\StaffNotice;
use App\Models\User;
use App\Support\Announcements\Announcements;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->announcements = app(Announcements::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->hr = Admin::factory()->withPermissions(['announcements'])->create();
    $this->design = insertRow('departments');
    $this->video = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->design);
    DB::connection('admin')->table('departments')->where('id', $this->design)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->designerAccount, $this->designer] = staffMember(departmentId: $this->design);
    [$this->editorAccount, $this->editor] = staffMember(departmentId: $this->video);
});

it('lets only Super Admins use the new staff targets', function (string $audience) {
    expect($this->announcements->mayPost($this->boss, $audience, null))->toBeTrue()
        ->and($this->announcements->mayPost($this->hr, $audience, null))->toBeFalse()
        ->and($this->announcements->mayPost($this->leaderAccount, $audience, null))->toBeFalse();
})->with(['departments', 'people', 'team_leaders', 'clients', 'client_list']);

it('keeps HR on all staff and a Team Leader on their own department', function () {
    expect($this->announcements->mayPost($this->hr, 'all', null))->toBeTrue()
        ->and($this->announcements->mayPost($this->leaderAccount, 'department', $this->design))->toBeTrue()
        ->and($this->announcements->mayPost($this->leaderAccount, 'department', $this->video))->toBeFalse();
});

it('refuses a wide audience from someone who may not use it', function () {
    $this->announcements->post($this->hr, 'Hi', 'Body', 'team_leaders', null, false);
})->throws(ValidationException::class);

it('needs a choice for several departments and for named people', function (string $audience) {
    $this->announcements->post($this->boss, 'Hi', 'Body', $audience, null, false, []);
})->with(['departments', 'people', 'client_list'])->throws(ValidationException::class);

it('sends to several chosen departments only', function () {
    $sent = $this->announcements->post($this->boss, 'Both teams', 'Body', 'departments', null, false, [$this->design, $this->video]);

    expect($sent->recipient_count)->toBe(3)
        ->and(StaffNotice::query()->pluck('admin_id')->all())->toContain($this->designerAccount->getKey(), $this->editorAccount->getKey(), $this->leaderAccount->getKey());
});

it('sends to one department of two when only that one is chosen', function () {
    $this->announcements->post($this->boss, 'Design only', 'Body', 'departments', null, false, [$this->design]);

    expect(StaffNotice::query()->pluck('admin_id')->all())->not->toContain($this->editorAccount->getKey());
});

it('sends to named people only', function () {
    $sent = $this->announcements->post($this->boss, 'Just you two', 'Body', 'people', null, false, [$this->designer->id, $this->editor->id]);

    expect($sent->recipient_count)->toBe(2)
        ->and(StaffNotice::query()->pluck('admin_id')->all())->not->toContain($this->leaderAccount->getKey());
});

it('sends to every Team Leader and nobody else', function () {
    $sent = $this->announcements->post($this->boss, 'Leaders', 'Body', 'team_leaders', null, false);

    expect($sent->recipient_count)->toBe(1)
        ->and(StaffNotice::query()->pluck('admin_id')->all())->toBe([$this->leaderAccount->getKey()]);
});

it('shows each person only the announcements meant for them', function () {
    $this->announcements->post($this->boss, 'Everyone', 'b', 'all', null, false);
    $this->announcements->post($this->boss, 'Design', 'b', 'departments', null, false, [$this->design]);
    $this->announcements->post($this->boss, 'Named', 'b', 'people', null, false, [$this->editor->id]);
    $this->announcements->post($this->boss, 'Leaders', 'b', 'team_leaders', null, false);

    $titles = fn ($employee) => $this->announcements->forEmployee($employee->refresh())->pluck('title')->sort()->values()->all();

    expect($titles($this->designer))->toBe(['Design', 'Everyone'])
        ->and($titles($this->editor))->toBe(['Everyone', 'Named'])
        ->and($titles($this->leader))->toBe(['Design', 'Everyone', 'Leaders']);
});

it('does not show a staff announcement to clients', function () {
    $client = User::factory()->create(['email_verified_at' => now()]);
    $this->announcements->post($this->boss, 'Staff only', 'b', 'all', null, false);

    expect($this->announcements->noticesFor($client))->toBe([]);
});

describe('to clients', function () {
    beforeEach(function () {
        $this->a = User::factory()->create(['email_verified_at' => now()]);
        $this->b = User::factory()->create(['email_verified_at' => now()]);
        $this->unverified = User::factory()->create(['email_verified_at' => null]);
    });

    it('emails every verified client and shows a notice on their dashboard', function () {
        $sent = $this->announcements->post($this->boss, 'Holiday', 'We close Friday', 'clients', null, false);

        expect($sent->recipient_count)->toBe(2);
        Mail::assertQueued(OrderFlowMail::class, 2);
        expect(collect($this->announcements->noticesFor($this->a))->pluck('title')->all())->toBe(['Holiday']);
    });

    it('reaches only the chosen clients', function () {
        $this->announcements->post($this->boss, 'Just A', 'b', 'client_list', null, false, [$this->a->id]);

        expect($this->announcements->noticesFor($this->a))->toHaveCount(1)
            ->and($this->announcements->noticesFor($this->b))->toBe([]);
        Mail::assertQueued(OrderFlowMail::class, 1);
    });

    it('stops showing a notice once the client closes it, for that client only', function () {
        $sent = $this->announcements->post($this->boss, 'Holiday', 'b', 'clients', null, false);

        $this->announcements->dismiss($this->a, $sent->id);

        expect($this->announcements->noticesFor($this->a))->toBe([])
            ->and($this->announcements->noticesFor($this->b))->toHaveCount(1);
    });

    it('closes a notice through the dashboard route', function () {
        $sent = $this->announcements->post($this->boss, 'Holiday', 'b', 'clients', null, false);

        $this->actingAs($this->a)->post("/dashboard/notices/{$sent->id}/dismiss")->assertRedirect();

        expect($this->announcements->noticesFor($this->a))->toBe([]);
    });

    it('ignores a request to close something that is not a client announcement', function () {
        $staff = $this->announcements->post($this->boss, 'Staff', 'b', 'all', null, false);

        $this->announcements->dismiss($this->a, $staff->id);

        expect(DB::table('client_announcement_dismissals')->count())->toBe(0);
    });

    it('stops showing a notice after thirty days', function () {
        $sent = $this->announcements->post($this->boss, 'Old news', 'b', 'clients', null, false);
        $sent->forceFill(['created_at' => now()->subDays(31)])->save();

        expect($this->announcements->noticesFor($this->a))->toBe([]);
    });

    it('is only offered to clients when the sender is a Super Admin', function () {
        $this->announcements->post($this->hr, 'Nope', 'b', 'clients', null, false);
    })->throws(ValidationException::class);
});
