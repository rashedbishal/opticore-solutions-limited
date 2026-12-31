<?php

use App\Leads\Models\Lead;
use App\Models\Admin;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * The server keeps UTC. What a person reads must still be right for them: a client's browser shows their own date
 * (so the portal sends an exact moment, never a bare UTC date), and the lead exports say which time they are in.
 */
it('sends the client portal order and task dates as exact moments, not bare UTC dates', function () {
    $user = User::factory()->create(['email' => 'tz@example.com']);
    // 20:00 UTC on 30 December is already the 31st in Bangladesh and still the 30th in New York
    $moment = Carbon::parse('2026-12-30 20:00:00', 'UTC');

    $order = Transaction::create(['name' => 'Tz', 'email' => $user->email, 'amount' => 10, 'currency' => 'USD', 'status' => 'Processing', 'transaction_id' => 'txn-tz-1']);
    $order->forceFill(['created_at' => $moment])->saveQuietly();
    $task = Task::factory()->create(['user_id' => $user->id, 'transaction_id' => $order->transaction_id]);
    $task->forceFill(['created_at' => $moment])->saveQuietly();

    $this->actingAs($user)->get(route('profile'))->assertInertia(function (Assert $page) use ($moment) {
        $page->has('orders.data.0.date')->has('tasks.data.0.date');

        foreach (['orders', 'tasks'] as $list) {
            $sent = $page->toArray()['props'][$list]['data'][0]['date'];

            // a date and a time with its zone, which the browser turns into the client's own day
            expect($sent)->toMatch('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/')
                ->and(Carbon::parse($sent)->equalTo($moment))->toBeTrue();
        }
    });
});

it('writes the lead export times in Bangladesh time and says so in the headings', function () {
    $manager = Admin::factory()->leadManager()->create();
    $lead = Lead::factory()->create(['name' => 'Clock Person']);
    // 20:00 UTC is 02:00 the next day in Bangladesh
    $lead->forceFill(['created_at' => Carbon::parse('2026-12-30 20:00:00', 'UTC')])->saveQuietly();

    $csv = $this->actingAs($manager, 'admin')->get(route('admin.leads.export', ['search' => 'Clock']))->assertOk()->streamedContent();

    expect($csv)->toContain('Created At (Bangladesh time)')->toContain('Closed At (Bangladesh time)')
        ->toContain('2026-12-31 02:00:00')
        ->not->toContain('2026-12-30 20:00:00');
});
