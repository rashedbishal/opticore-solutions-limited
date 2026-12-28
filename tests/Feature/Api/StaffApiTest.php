<?php

use App\Models\Announcement;
use App\Models\AttendanceSetting;
use App\Support\Attendance\AttendanceClock;
use App\Support\Chat\StaffChat;
use App\Support\Leave\Leaves;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    Mail::fake();
    Storage::fake('local');
    $this->department = insertRow('departments');
    [$this->account, $this->me] = staffMember(departmentId: $this->department);
    [$this->otherAccount, $this->other] = staffMember(departmentId: $this->department);
});

function asStaff($account): void
{
    Sanctum::actingAs($account, ['*']);
}

it('refuses calls without a token', function (string $path) {
    $this->getJson("/api/v1/staff/{$path}")->assertUnauthorized();
})->with(['attendance', 'task-statuses', 'announcements', 'leave-requests', 'expenses', 'meetings', 'chat/rooms', 'documents']);

describe('attendance', function () {
    it('shows no day yet before starting', function () {
        asStaff($this->account);

        $this->getJson('/api/v1/staff/attendance')->assertOk()->assertJsonPath('data.today', null)->assertJsonPath('data.running', false);
    });

    it('refuses to start the day away from the office on a day that is not remote', function () {
        AttendanceSetting::current()->forceFill(['office_ips' => '10.20.30.0/24'])->save();
        asStaff($this->account);

        $this->postJson('/api/v1/staff/attendance/start')->assertStatus(422);
    });

    it('starts the day on an approved remote day, then takes a break and ends it', function () {
        AttendanceSetting::current()->forceFill(['office_ips' => '10.20.30.0/24'])->save();
        insertRow('remote_work_days', ['employee_id' => $this->me->id, 'work_date' => app(AttendanceClock::class)->today()]);
        asStaff($this->account);

        $this->postJson('/api/v1/staff/attendance/start')->assertCreated()->assertJsonPath('data.source', 'remote');
        $this->postJson('/api/v1/staff/attendance/break')->assertOk()->assertJsonPath('data.on_break', true);
        $this->postJson('/api/v1/staff/attendance/break')->assertOk()->assertJsonPath('data.on_break', false);
        $this->postJson('/api/v1/staff/attendance/end')->assertOk();
        $this->getJson('/api/v1/staff/attendance')->assertJsonPath('data.running', false);
    });

    it('refuses a break or an end when no day is running', function () {
        asStaff($this->account);

        $this->postJson('/api/v1/staff/attendance/break')->assertStatus(422);
        $this->postJson('/api/v1/staff/attendance/end')->assertStatus(422);
    });
});

describe('tasks', function () {
    beforeEach(function () {
        $this->built = projectWithTask($this->department);
        DB::table('project_task_assignees')->insert(['project_task_id' => $this->built['task'], 'employee_id' => $this->me->id, 'created_at' => now(), 'updated_at' => now()]);
        $this->done = DB::table('project_statuses')->insertGetId(['name' => 'Done', 'sort_order' => 9, 'is_finished' => true, 'created_at' => now(), 'updated_at' => now()]);
    });

    it('lists the statuses', function () {
        asStaff($this->account);

        $this->getJson('/api/v1/staff/task-statuses')->assertOk()->assertJsonStructure(['data' => [['id', 'name', 'is_finished']]]);
    });

    it('lets an assignee move their own task', function () {
        asStaff($this->account);

        $this->postJson("/api/v1/staff/tasks/{$this->built['task']}/status", ['status_id' => $this->done])->assertOk()->assertJsonPath('data.status_id', $this->done);
    });

    it('does not find the task for someone who is neither an assignee nor the Team Leader', function () {
        asStaff($this->otherAccount);

        $this->postJson("/api/v1/staff/tasks/{$this->built['task']}/status", ['status_id' => $this->done])->assertNotFound();
        expect(DB::table('project_tasks')->where('id', $this->built['task'])->value('status_id'))->not->toBe($this->done);
    });

    it('lets the department\'s Team Leader move it', function () {
        DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->other->id]);
        asStaff($this->otherAccount);

        $this->postJson("/api/v1/staff/tasks/{$this->built['task']}/status", ['status_id' => $this->done])->assertOk();
    });

    it('refuses a status that does not exist', function () {
        asStaff($this->account);

        $this->postJson("/api/v1/staff/tasks/{$this->built['task']}/status", ['status_id' => 99999])->assertStatus(422);
    });

    it('shows priority on the task list', function () {
        DB::table('project_tasks')->where('id', $this->built['task'])->update(['priority' => 'critical']);
        asStaff($this->account);

        $this->getJson('/api/v1/staff/tasks')->assertOk()->assertJsonPath('data.0.priority', 'critical');
    });
});

it('lists only announcements meant for this person', function () {
    Announcement::create(['title' => 'For all', 'body' => 'b', 'audience' => 'all', 'sender_name' => 'Boss', 'recipient_count' => 1]);
    Announcement::create(['title' => 'For someone else', 'body' => 'b', 'audience' => 'people', 'target_ids' => [$this->other->id], 'sender_name' => 'Boss', 'recipient_count' => 1]);
    asStaff($this->account);

    $this->getJson('/api/v1/staff/announcements')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'For all');
});

it('gives the person’s own leave balances', function () {
    $type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    insertRow('leave_types', ['name' => 'Retired type', 'is_active' => false]);
    insertRow('leave_entitlements', ['employment_type_id' => $this->me->employment_type_id, 'leave_type_id' => $type, 'days' => 10]);
    asStaff($this->account);

    $rows = collect($this->getJson('/api/v1/staff/leave')->assertOk()->json('data'))->keyBy('type');

    // (the hidden type is not offered; other types come with the database)
    expect($rows->has('Retired type'))->toBeFalse()->and((float) $rows['Casual']['entitled'])->toBe(10.0)->and((float) $rows['Casual']['left'])->toBe(10.0);
});

it('gives only the person’s own payslips, and only for months that are paid', function () {
    $paid = insertRow('payroll_runs', ['period' => '2026-10', 'status' => 'paid']);
    $draft = insertRow('payroll_runs', ['period' => '2026-11', 'status' => 'draft']);
    $slip = fn (int $run, int $employee) => insertRow('payslips', ['payroll_run_id' => $run, 'employee_id' => $employee, 'gross' => 100, 'net' => 100, 'lines' => '[]', 'pay_method' => 'bank']);
    $slip($paid, $this->me->id);
    $slip($draft, $this->me->id);
    $slip($paid, $this->other->id);
    asStaff($this->account);

    $this->getJson('/api/v1/staff/payslips')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.period', '2026-10');
});

/** A day some days ahead that is not the Friday weekly off day (leave on an off day alone is refused). */
function leaveDay(int $ahead): Carbon
{
    $day = Carbon::now()->addDays($ahead);

    while ($day->dayOfWeek === 5) {
        $day->addDay();
    }

    return $day;
}

describe('leave', function () {
    beforeEach(function () {
        $this->type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
        insertRow('leave_entitlements', ['employment_type_id' => $this->me->employment_type_id, 'leave_type_id' => $this->type, 'days' => 10]);
        $this->leave = app(Leaves::class)->request($this->me, $this->type, leaveDay(5), leaveDay(5), false, null)->id;
    });

    it('lists the person\'s own requests only', function () {
        insertRow('leave_requests', ['employee_id' => $this->other->id, 'leave_type_id' => $this->type, 'from_date' => now()->addDays(6)->toDateString(), 'to_date' => now()->addDays(6)->toDateString(), 'days' => 1, 'status' => 'pending']);
        asStaff($this->account);

        $this->getJson('/api/v1/staff/leave-requests')->assertOk()->assertJsonCount(1, 'data');
    });

    it('cancels the person\'s own pending request', function () {
        asStaff($this->account);

        $this->postJson("/api/v1/staff/leave-requests/{$this->leave}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');
    });

    it('does not find somebody else\'s request', function () {
        asStaff($this->otherAccount);

        $this->postJson("/api/v1/staff/leave-requests/{$this->leave}/cancel")->assertNotFound();
        expect(DB::connection('admin')->table('leave_requests')->where('id', $this->leave)->value('status'))->toBe('pending');
    });

    it('takes hourly leave when the office allows it', function () {
        AttendanceSetting::current()->forceFill(['leave_hour_step' => 0.5, 'leave_hours_per_day' => 8, 'leave_min_unit' => 0.5])->save();
        asStaff($this->account);
        $day = leaveDay(9)->toDateString();

        $this->postJson('/api/v1/staff/leave-requests', ['leave_type_id' => $this->type, 'from' => $day, 'to' => $day, 'hours' => 2])->assertCreated();

        expect((float) DB::connection('admin')->table('leave_requests')->where('employee_id', $this->me->id)->where('hours', 2)->value('days'))->toBe(0.25);
    });
});

describe('expenses', function () {
    beforeEach(fn () => $this->category = insertRow('expense_categories', ['name' => 'Travel', 'is_active' => true], 'pgsql'));

    it('lists categories and the person\'s own expenses', function () {
        asStaff($this->account);

        $this->getJson('/api/v1/staff/expenses')->assertOk()->assertJsonPath('data.mine', [])->assertJsonFragment(['name' => 'Travel']);
    });

    it('submits an expense', function () {
        asStaff($this->account);

        $this->postJson('/api/v1/staff/expenses', ['expense_category_id' => $this->category, 'amount' => 500, 'spent_on' => now()->toDateString(), 'description' => 'Taxi to client'])
            ->assertCreated()->assertJsonPath('data.status', 'pending');
    });

    it('refuses a missing amount or a date in the future', function () {
        asStaff($this->account);

        $this->postJson('/api/v1/staff/expenses', ['expense_category_id' => $this->category, 'spent_on' => now()->addDay()->toDateString(), 'description' => 'x'])->assertStatus(422);
    });

    it('asks for a receipt above the limit', function () {
        asStaff($this->account);

        $this->postJson('/api/v1/staff/expenses', ['expense_category_id' => $this->category, 'amount' => 99999, 'spent_on' => now()->toDateString(), 'description' => 'Equipment'])->assertStatus(422);
    });
});

it('lists the person\'s upcoming meetings only', function () {
    DB::statement('SET session_replication_role = replica');
    $mine = insertRow('meetings', ['id' => (string) Str::ulid(), 'title' => 'Kickoff', 'starts_at' => now()->addDay(), 'status' => 'scheduled', 'created_at' => now(), 'updated_at' => now()], 'pgsql');
    insertRow('meetings', ['id' => (string) Str::ulid(), 'title' => 'Not mine', 'starts_at' => now()->addDay(), 'status' => 'scheduled', 'created_at' => now(), 'updated_at' => now()], 'pgsql');
    insertRow('meeting_attendees', ['meeting_id' => $mine, 'employee_id' => $this->me->id], 'pgsql');
    asStaff($this->account);

    $this->getJson('/api/v1/staff/meetings')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Kickoff');
});

describe('chat', function () {
    beforeEach(function () {
        $this->chat = app(StaffChat::class);
        $this->room = $this->chat->direct($this->me, $this->other);
        $this->chat->send($this->room, $this->other, 'Hello there');
        [$this->outsiderAccount] = staffMember();
    });

    it('lists the person\'s rooms with unread counts', function () {
        asStaff($this->account);

        $this->getJson('/api/v1/staff/chat/rooms')->assertOk()->assertJsonPath('data.0.unread', 1);
    });

    it('shows a room\'s messages to a member and marks them read', function () {
        asStaff($this->account);

        $this->getJson("/api/v1/staff/chat/rooms/{$this->room->id}/messages")->assertOk()->assertJsonPath('data.0.body', 'Hello there')->assertJsonPath('data.0.mine', false);
        $this->getJson('/api/v1/staff/chat/rooms')->assertJsonPath('data.0.unread', 0);
    });

    it('does not open a room to someone outside it', function () {
        asStaff($this->outsiderAccount);

        $this->getJson("/api/v1/staff/chat/rooms/{$this->room->id}/messages")->assertNotFound();
        $this->postJson("/api/v1/staff/chat/rooms/{$this->room->id}/messages", ['body' => 'let me in'])->assertNotFound();
    });

    it('sends a message, and refuses an empty one', function () {
        asStaff($this->account);

        $this->postJson("/api/v1/staff/chat/rooms/{$this->room->id}/messages", ['body' => 'Hi back'])->assertCreated();
        $this->postJson("/api/v1/staff/chat/rooms/{$this->room->id}/messages", [])->assertStatus(422);
        expect($this->room->messages()->count())->toBe(2);
    });

    it('refuses a file of a kind chat does not take', function () {
        asStaff($this->account);

        $this->postJson("/api/v1/staff/chat/rooms/{$this->room->id}/messages", ['body' => 'see', 'file' => UploadedFile::fake()->create('run.php', 5, 'application/x-php')])->assertStatus(422);
    });
});

describe('documents', function () {
    beforeEach(function () {
        Storage::disk('local')->put('employee-documents/mine.pdf', 'pdf');
        $this->mine = insertRow('employee_documents', ['employee_id' => $this->me->id, 'title' => 'Joining letter', 'file_path' => 'employee-documents/mine.pdf', 'original_name' => 'joining.pdf', 'size' => 3, 'created_at' => now(), 'updated_at' => now()]);
        $this->theirs = insertRow('employee_documents', ['employee_id' => $this->other->id, 'title' => 'Their letter', 'file_path' => 'employee-documents/mine.pdf', 'original_name' => 'theirs.pdf', 'size' => 3, 'created_at' => now(), 'updated_at' => now()]);
    });

    it('lists only the person\'s own documents', function () {
        asStaff($this->account);

        $this->getJson('/api/v1/staff/documents')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Joining letter');
    });

    it('downloads an own document and does not find someone else\'s', function () {
        asStaff($this->account);

        $this->get("/api/v1/staff/documents/{$this->mine}")->assertOk()->assertDownload('joining.pdf');
        $this->getJson("/api/v1/staff/documents/{$this->theirs}")->assertNotFound();
    });
});
