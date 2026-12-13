<?php

use App\Models\Company;
use App\Models\Meeting;
use App\Models\ProjectTask;
use App\Models\StaffNotice;
use App\Models\User;
use App\Support\Meetings\Meetings;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 06:00'));
    Mail::fake();
    $this->meetings = app(Meetings::class);
    [$this->orgAccount, $this->organizer] = staffMember();
    [$this->guestAccount, $this->guest] = staffMember();
    [$this->otherAccount, $this->other] = staffMember();
});

afterEach(fn () => Carbon::setTestNow());

function schedule($test, array $data = [], array $staff = [], array $clients = []): Meeting
{
    return $test->meetings->schedule($test->organizer, $data + ['title' => 'Kickoff', 'starts_at' => '2026-12-20 15:00', 'duration_minutes' => 45], $staff ?: [$test->guest->id], $clients);
}

describe('scheduling', function () {
    it('takes the time as Dhaka time, stores it in UTC, and puts the organizer in as coming', function () {
        $meeting = schedule($this);

        expect($meeting->starts_at->format('Y-m-d H:i'))->toBe('2026-12-20 09:00')
            ->and($meeting->attendees()->where('employee_id', $this->organizer->id)->value('response'))->toBe('yes')
            ->and($meeting->attendees()->where('employee_id', $this->guest->id)->value('response'))->toBe('pending');
    });

    it('refuses a time in the past', function () {
        schedule($this, ['starts_at' => '2026-12-14 10:00']);
    })->throws(ValidationException::class);

    it('invites each person once, and tells everyone but the organizer', function () {
        schedule($this);

        expect(StaffNotice::query()->pluck('admin_id')->all())->toBe([$this->guestAccount->getKey()]);
    });

    it('does not invite someone who has left', function () {
        DB::connection('admin')->table('employees')->where('id', $this->guest->id)->update(['status' => 'former']);

        expect(schedule($this)->attendees()->count())->toBe(1);
    });
});

describe('repeating meetings', function () {
    it('makes one meeting for each date in a series, with one invitation', function (string $repeat, string $secondDate) {
        $first = schedule($this, ['repeat' => $repeat, 'times' => 3]);

        $series = Meeting::query()->where('series_id', $first->series_id)->orderBy('starts_at')->get();

        expect($series)->toHaveCount(3)->and($series[1]->starts_at->setTimezone('Asia/Dhaka')->toDateString())->toBe($secondDate)
            ->and(StaffNotice::query()->count())->toBe(1);
    })->with([['weekly', '2026-12-27'], ['fortnightly', '2027-01-03'], ['monthly', '2027-01-20']]);

    it('stops at twenty-six', function () {
        $first = schedule($this, ['repeat' => 'weekly', 'times' => 99]);

        expect(Meeting::query()->where('series_id', $first->series_id)->count())->toBe(26);
    });

    it('cancels this one, or this one and all later ones', function () {
        $first = schedule($this, ['repeat' => 'weekly', 'times' => 3]);
        $second = Meeting::query()->where('series_id', $first->series_id)->orderBy('starts_at')->skip(1)->first();

        $this->meetings->cancel($second, $this->organizer, true);

        expect(Meeting::query()->where('series_id', $first->series_id)->orderBy('starts_at')->pluck('status')->all())->toBe(['scheduled', 'cancelled', 'cancelled']);
    });
});

describe('clients', function () {
    it('can be invited only to a meeting about their own company\'s project', function () {
        $company = Company::factory()->create();
        $client = User::factory()->create();
        $client->forceFill(['company_id' => $company->id])->save();
        $project = projectWithTask(project: ['company_id' => $company->id])['project'];
        $strangerProject = projectWithTask()['project'];

        $meeting = schedule($this, ['project_id' => $project->id], [], [$client->id]);

        expect($meeting->attendees()->where('user_id', $client->id)->exists())->toBeTrue()
            ->and(fn () => schedule($this, ['project_id' => $strangerProject->id], [], [$client->id]))->toThrow(ValidationException::class)
            ->and(fn () => schedule($this, [], [], [$client->id]))->toThrow(ValidationException::class);
    });
});

describe('the organizer\'s rights', function () {
    beforeEach(fn () => $this->meeting = schedule($this));

    it('belong to the organizer alone', function () {
        expect(fn () => $this->meetings->cancel($this->meeting, $this->guest))->toThrow(HttpException::class)
            ->and(fn () => $this->meetings->saveMinutes($this->meeting, $this->other, 'x'))->toThrow(HttpException::class)
            ->and(fn () => $this->meetings->addAction($this->meeting, $this->guest, 'x', null, null))->toThrow(HttpException::class);
    });

    it('cancel tells the guests', function () {
        StaffNotice::query()->delete();

        $this->meetings->cancel($this->meeting, $this->organizer);

        expect($this->meeting->refresh()->status)->toBe('cancelled')->and(StaffNotice::query()->where('title', 'like', 'Cancelled%')->count())->toBe(1);
    });

    it('keep the minutes', function () {
        $this->meetings->saveMinutes($this->meeting, $this->organizer, 'We agreed the plan');

        expect($this->meeting->refresh()->minutes)->toBe('We agreed the plan');
    });
});

describe('action items', function () {
    beforeEach(function () {
        $this->built = projectWithTask();
        $this->meeting = schedule($this, ['project_id' => $this->built['project']->id]);
    });

    it('go to an active employee only', function () {
        DB::connection('admin')->table('employees')->where('id', $this->other->id)->update(['status' => 'former']);

        $this->meetings->addAction($this->meeting, $this->organizer, 'Send the logo', $this->other->id, null);
    })->throws(ValidationException::class);

    it('become a task on one of the project\'s parts, with the same person and date, once', function () {
        $action = $this->meetings->addAction($this->meeting, $this->organizer, 'Send the logo', $this->guest->id, '2026-12-22');

        $this->meetings->toTask($action, $this->meeting, $this->organizer, $this->built['sub']);

        $task = ProjectTask::query()->findOrFail($action->refresh()->project_task_id);

        expect($task->title)->toBe('Send the logo')->and($task->due_on->toDateString())->toBe('2026-12-22')->and($task->assigneeIds())->toBe([$this->guest->id])
            ->and(fn () => $this->meetings->toTask($action, $this->meeting, $this->organizer, $this->built['sub']))->toThrow(ValidationException::class);
    });

    it('cannot become a task on another project\'s part', function () {
        $action = $this->meetings->addAction($this->meeting, $this->organizer, 'x', null, null);

        $this->meetings->toTask($action, $this->meeting, $this->organizer, projectWithTask()['sub']);
    })->throws(ValidationException::class);
});

describe('reminders', function () {
    it('go out once for a meeting starting within a day, and not for later or cancelled ones', function () {
        $soon = schedule($this, ['starts_at' => '2026-12-14 20:00']);
        schedule($this, ['starts_at' => '2026-12-25 10:00']);
        $cancelled = schedule($this, ['starts_at' => '2026-12-14 21:00']);
        $this->meetings->cancel($cancelled, $this->organizer);

        expect($this->meetings->sendReminders())->toBe(1)->and($soon->refresh()->reminded_at)->not->toBeNull()->and($this->meetings->sendReminders())->toBe(0);
    });
});
