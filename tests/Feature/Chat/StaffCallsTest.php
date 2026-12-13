<?php

use App\Events\StaffCallSignal;
use App\Models\StaffCall;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    Event::fake([StaffCallSignal::class]);
    [$this->aAccount, $this->a] = staffMember();
    [$this->bAccount, $this->b] = staffMember();
    [$this->cAccount, $this->c] = staffMember();
    [$this->dAccount, $this->d] = staffMember();
    [$this->outsiderAccount, $this->outsiderEmployee] = staffMember();
});

/** One person rings others; each call here is one request, one person. */
function ring($test, $caller, array $ids, bool $video = false)
{
    return $test->actingAs($caller, 'admin')->postJson(route('staff.calls.store'), ['employee_ids' => $ids, 'video' => $video]);
}

describe('ringing', function () {
    it('rings each colleague, with the caller already in', function () {
        $id = ring($this, $this->aAccount, [$this->b->id, $this->c->id], true)->assertOk()->json('id');

        $call = StaffCall::query()->findOrFail($id);

        expect($call->video)->toBeTrue()->and($call->participants()->count())->toBe(3)->and($call->participants()->whereNotNull('joined_at')->pluck('employee_id')->all())->toBe([$this->a->id]);
        Event::assertDispatched(StaffCallSignal::class, 2);
    });

    it('holds at most four people', function () {
        ring($this, $this->aAccount, [$this->b->id, $this->c->id, $this->d->id, $this->outsiderEmployee->id])->assertStatus(422);
    });

    it('refuses nobody, yourself, duplicates, and people who have left or do not exist', function () {
        ring($this, $this->aAccount, [])->assertStatus(422);
        ring($this, $this->aAccount, [$this->a->id])->assertStatus(422);
        ring($this, $this->aAccount, [$this->b->id, $this->b->id])->assertStatus(422);
        ring($this, $this->aAccount, [999999])->assertStatus(422);

        DB::connection('admin')->table('employees')->where('id', $this->b->id)->update(['status' => 'former']);
        ring($this, $this->aAccount, [$this->b->id])->assertStatus(422);

        expect(StaffCall::query()->count())->toBe(0);
    });
});

describe('answering', function () {
    beforeEach(fn () => $this->call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id, $this->c->id])->json('id')));

    it('lets an invited person in and tells them who is already there', function () {
        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.join', $this->call->id))->assertOk()->assertJsonPath('peers.0.id', $this->a->id);

        expect($this->call->refresh()->answered_at)->not->toBeNull();
    });

    it('shows the second answerer the first', function () {
        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.join', $this->call->id))->assertOk();
        $peers = $this->actingAs($this->cAccount, 'admin')->postJson(route('staff.calls.join', $this->call->id))->assertOk()->json('peers');

        expect(collect($peers)->pluck('id')->sort()->values()->all())->toBe(collect([$this->a->id, $this->b->id])->sort()->values()->all());
    });

    it('is closed to someone who was not invited', function () {
        $this->actingAs($this->dAccount, 'admin')->postJson(route('staff.calls.join', $this->call->id))->assertNotFound();
    });

    it('is refused once the call has ended', function () {
        $this->call->update(['ended_at' => now()]);

        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.join', $this->call->id))->assertStatus(409);
    });
});

describe('passing set-up messages', function () {
    beforeEach(fn () => $this->call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id])->json('id')));

    it('goes from one person in the call to another, with the line break put back', function () {
        $this->actingAs($this->aAccount, 'admin')->postJson(route('staff.calls.signal', $this->call->id), ['to' => $this->b->id, 'type' => 'offer', 'data' => ['sdp' => "v=0\r\n"]])->assertOk();

        Event::assertDispatched(StaffCallSignal::class, fn ($e) => ($e->signal['type'] ?? null) === 'offer' && str_ends_with($e->signal['data']['sdp'], "\r\n"));
    });

    it('refuses someone outside the call, a message to yourself or to a stranger, and a made-up type', function () {
        $send = fn ($who, array $body) => $this->actingAs($who, 'admin')->postJson(route('staff.calls.signal', $this->call->id), $body + ['type' => 'ice', 'data' => ['candidate' => 'x']]);

        $send($this->dAccount, ['to' => $this->a->id])->assertNotFound();
        $send($this->aAccount, ['to' => $this->a->id])->assertNotFound();
        $send($this->aAccount, ['to' => $this->d->id])->assertNotFound();
        $send($this->aAccount, ['to' => $this->b->id, 'type' => 'shell'])->assertStatus(422);
    });

    it('is refused once the call has ended', function () {
        $this->call->update(['ended_at' => now()]);

        $this->actingAs($this->aAccount, 'admin')->postJson(route('staff.calls.signal', $this->call->id), ['to' => $this->b->id, 'type' => 'ice', 'data' => ['candidate' => 'x']])->assertStatus(409);
    });
});

describe('hanging up', function () {
    it('ends a one-to-one call for both when either leaves', function () {
        $call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id])->json('id'));
        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.join', $call->id));

        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertOk();

        expect($call->refresh()->ended_at)->not->toBeNull();
    });

    it('ends a ring nobody answered when the caller gives up', function () {
        $call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id])->json('id'));

        $this->actingAs($this->aAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertOk();

        expect($call->refresh()->ended_at)->not->toBeNull();
    });

    it('keeps a group call going while two are still in it', function () {
        $call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id, $this->c->id])->json('id'));
        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.join', $call->id));
        $this->actingAs($this->cAccount, 'admin')->postJson(route('staff.calls.join', $call->id));

        $this->actingAs($this->cAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertOk();

        expect($call->refresh()->ended_at)->toBeNull();
    });

    it('lets someone decline without ending a call others have joined', function () {
        $call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id, $this->c->id])->json('id'));
        $this->actingAs($this->bAccount, 'admin')->postJson(route('staff.calls.join', $call->id));

        $this->actingAs($this->cAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertOk();

        expect($call->refresh()->ended_at)->toBeNull();
    });

    it('is harmless to do twice, and closed to people not in the call', function () {
        $call = StaffCall::query()->findOrFail(ring($this, $this->aAccount, [$this->b->id])->json('id'));
        $this->actingAs($this->aAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertOk();

        $this->actingAs($this->aAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertOk();
        $this->actingAs($this->dAccount, 'admin')->postJson(route('staff.calls.leave', $call->id))->assertNotFound();
    });
});
