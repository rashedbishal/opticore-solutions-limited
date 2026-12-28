<?php

use App\Models\Admin;
use App\Models\OffboardingItem;
use App\Models\OffboardingTemplate;
use App\Support\Security\ActionReasons;
use App\Support\Staff\Offboarding;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->leaving = app(Offboarding::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    OffboardingTemplate::query()->delete();
    OffboardingTemplate::create(['title' => 'Return laptop', 'is_active' => true, 'sort_order' => 1]);
    OffboardingTemplate::create(['title' => 'Hand over files', 'is_active' => true, 'sort_order' => 2]);
    OffboardingTemplate::create(['title' => 'Old step', 'is_active' => false, 'sort_order' => 3]);
    $this->department = insertRow('departments');
    [$this->account, $this->employee] = staffMember(departmentId: $this->department);
    $this->employee->employmentType->update(['notice_period_days' => 30]);
    $this->notice = Carbon::parse('2026-12-01');
});

function startLeaving($test, ?Carbon $lastDay = null)
{
    return $test->leaving->start($test->employee->refresh(), 'resignation', 'new job', $test->notice, $lastDay, $test->boss);
}

describe('starting', function () {
    it('sets the last day from the notice period, copies the active checklist and marks the person as leaving', function () {
        $record = startLeaving($this);

        expect($record->last_working_day->toDateString())->toBe('2026-12-31')
            ->and($record->items()->orderBy('sort_order')->pluck('title')->all())->toBe(['Return laptop', 'Hand over files'])
            ->and($this->employee->refresh()->status)->toBe('offboarding');
    });

    it('takes a last day the admin gives, but not one before the notice', function () {
        expect(startLeaving($this, Carbon::parse('2026-12-10'))->last_working_day->toDateString())->toBe('2026-12-10');
    });

    it('refuses a last day before the notice date', function () {
        startLeaving($this, Carbon::parse('2026-11-20'));
    })->throws(ValidationException::class);

    it('refuses someone who is not active', function () {
        startLeaving($this);

        startLeaving($this);
    })->throws(ValidationException::class);
});

describe('the checklist', function () {
    beforeEach(fn () => $this->record = startLeaving($this));

    it('ticks and unticks a step, noting who did it', function () {
        $item = $this->record->items()->first();

        $this->leaving->tick($item, true, 'done', $this->boss);
        expect($item->refresh()->done_at)->not->toBeNull()->and($item->done_by_name)->toBe($this->boss->name);

        $this->leaving->tick($item, false, null, $this->boss);
        expect($item->refresh()->done_at)->toBeNull();
    });

    it('is closed once the process has ended', function () {
        $this->leaving->cancel($this->record);

        $this->leaving->tick($this->record->items()->first(), true, null, $this->boss);
    })->throws(ValidationException::class);
});

describe('changing your mind', function () {
    it('keeps the employee, and cannot be done twice', function () {
        $record = startLeaving($this);

        $this->leaving->cancel($record);

        expect($this->employee->refresh()->status)->toBe('active')->and($record->refresh()->status)->toBe('cancelled')
            ->and(fn () => $this->leaving->cancel($record->refresh()))->toThrow(ValidationException::class);
    });
});

describe('finishing', function () {
    beforeEach(function () {
        $this->record = startLeaving($this);
        $this->record->items()->get()->each(fn (OffboardingItem $i) => $this->leaving->tick($i, true, null, $this->boss));
        $this->record->refresh();
        // Completing is possible from the last working day.
        Carbon::setTestNow($this->record->last_working_day->copy()->setTime(18, 0));
    });

    afterEach(fn () => Carbon::setTestNow());

    it('refuses before the last working day, and leaves the login on', function () {
        Carbon::setTestNow($this->record->last_working_day->copy()->subDay());

        expect(fn () => $this->leaving->complete($this->record, null))->toThrow(ValidationException::class, 'last working day');
        expect($this->account->refresh()->disabled_at)->toBeNull()->and($this->employee->refresh()->status)->toBe('offboarding');
    });

    it('marks the person as left, switches off the login and signs out their tokens', function () {
        $this->account->createToken('phone');

        $this->leaving->complete($this->record, 'Good luck');

        expect($this->employee->refresh()->status)->toBe('former')
            ->and($this->account->refresh()->disabled_at)->not->toBeNull()
            ->and($this->account->tokens()->count())->toBe(0)
            ->and($this->record->refresh()->status)->toBe('completed')->and($this->record->closing_note)->toBe('Good luck');
    });

    it('waits for every step', function () {
        $this->record->items()->first()->update(['done_at' => null]);

        try {
            $this->leaving->complete($this->record, null);
        } catch (ValidationException $e) {
            expect($e->errors()['offboarding'][0])->toContain('1 checklist step');

            return;
        }

        $this->fail('Should have refused.');
    });

    it('will not leave a department without its Team Leader', function () {
        DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->employee->id]);

        $this->leaving->complete($this->record, null);
    })->throws(ValidationException::class);

    it('will not leave people reporting to someone who has gone', function () {
        [, $junior] = staffMember(employee: ['reports_to_employee_id' => $this->employee->id]);

        try {
            $this->leaving->complete($this->record, null);
        } catch (ValidationException $e) {
            expect($e->errors()['offboarding'][0])->toContain($junior->full_name);

            return;
        }

        $this->fail('Should have refused.');
    });

    it('cannot be finished twice', function () {
        $this->leaving->complete($this->record, null);

        $this->leaving->complete($this->record->refresh(), null);
    })->throws(ValidationException::class);

    it('stops the person from signing in to the staff portal afterwards', function () {
        $this->leaving->complete($this->record, null);

        $this->post(route('staff.login'), ['email' => $this->account->email, 'password' => 'password'])->assertSessionHasErrors();
        $this->assertGuest('admin');
    });
});

it('keeps starting someone\'s leaving behind a reason when that is switched on', function () {
    ActionReasons::set(['admin.employees.offboarding.start']);

    expect(ActionReasons::required())->toContain('admin.employees.offboarding.start');

    ActionReasons::set([]);
});
