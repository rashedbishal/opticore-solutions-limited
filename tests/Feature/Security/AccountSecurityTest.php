<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\Company;
use App\Models\EditPermission;
use App\Models\StaffNotice;
use App\Support\Audit\AuditLogger;
use App\Support\Security\AccountLock;
use App\Support\Security\ActionReasons;
use App\Support\Security\NewDeviceAlert;
use App\Support\Security\PreviousEditor;
use App\Support\Security\Sessions;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
});

describe('locking an account after wrong passwords', function () {
    beforeEach(function () {
        $this->lock = app(AccountLock::class);
        $this->admin = Admin::factory()->create(['is_super_admin' => false, 'full_access' => true]);
    });

    it('counts each wrong password and locks at the limit, telling the person by email', function () {
        $limit = (int) config('security.lock_after');

        foreach (range(1, $limit) as $i) {
            $this->lock->failed(new Failed('admin', $this->admin->fresh(), []));
        }

        $fresh = $this->admin->fresh();

        expect((int) $fresh->getAttribute('failed_logins'))->toBe($limit)->and($fresh->getAttribute('locked_at'))->not->toBeNull();
        Mail::assertQueued(OrderFlowMail::class, 1);
    });

    it('does not lock before the limit', function () {
        $this->lock->failed(new Failed('admin', $this->admin->fresh(), []));

        expect($this->admin->fresh()->getAttribute('locked_at'))->toBeNull();
        Mail::assertNothingQueued();
    });

    it('starts counting again after a good sign-in', function () {
        $this->lock->failed(new Failed('admin', $this->admin->fresh(), []));
        $this->lock->failed(new Failed('admin', $this->admin->fresh(), []));

        $this->lock->succeeded(new Login('admin', $this->admin->fresh(), false));

        expect((int) $this->admin->fresh()->getAttribute('failed_logins'))->toBe(0);
    });

    it('can be unlocked', function () {
        foreach (range(1, (int) config('security.lock_after')) as $i) {
            $this->lock->failed(new Failed('admin', $this->admin->fresh(), []));
        }

        AccountLock::unlock($this->admin->fresh());

        expect($this->admin->fresh()->getAttribute('locked_at'))->toBeNull()->and((int) $this->admin->fresh()->getAttribute('failed_logins'))->toBe(0);
    });

    it('never locks the mother admin out', function () {
        $mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);

        foreach (range(1, 10) as $i) {
            $this->lock->failed(new Failed('admin', $mother->fresh(), []));
        }

        expect($mother->fresh()->getAttribute('locked_at'))->toBeNull();
    });

    it('ignores wrong passwords on other guards', function () {
        $this->lock->failed(new Failed('web', $this->admin->fresh(), []));

        expect((int) $this->admin->fresh()->getAttribute('failed_logins'))->toBe(0);
    });
});

describe('staff sessions', function () {
    it('reports a sign-in as ended only after it was ended from elsewhere', function () {
        $admin = Admin::factory()->create();
        $row = DB::connection('admin')->table('admin_sessions')->insertGetId(['admin_id' => $admin->getKey(), 'token_hash' => hash('sha256', 'tok'), 'ip_address' => '127.0.0.1', 'user_agent' => 'x', 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);

        expect(Sessions::ended('tok'))->toBeFalse()->and(Sessions::ended('unknown'))->toBeFalse();

        DB::connection('admin')->table('admin_sessions')->where('id', $row)->update(['ended_at' => now()]);

        expect(Sessions::ended('tok'))->toBeTrue();
    });

    it('notes that a sign-in was used, but not on every call', function () {
        $admin = Admin::factory()->create();
        $row = DB::connection('admin')->table('admin_sessions')->insertGetId(['admin_id' => $admin->getKey(), 'token_hash' => hash('sha256', 'old'), 'ip_address' => '127.0.0.1', 'user_agent' => 'x', 'last_seen_at' => now()->subMinutes(10), 'created_at' => now(), 'updated_at' => now()]);

        Sessions::ended('old');
        $seen = DB::connection('admin')->table('admin_sessions')->where('id', $row)->value('last_seen_at');

        expect(now()->diffInMinutes($seen, true))->toBeLessThan(1);
    });
});

describe('a sign-in from a new device', function () {
    beforeEach(function () {
        $this->alert = app(NewDeviceAlert::class);
        $this->admin = Admin::factory()->create();
    });

    it('says nothing for the very first device', function () {
        $this->alert->handle(new Login('admin', $this->admin, false));

        expect(DB::connection('admin')->table('admin_known_devices')->where('admin_id', $this->admin->getKey())->count())->toBe(1);
        Mail::assertNothingQueued();
    });

    it('emails the person about a second, unknown device', function () {
        request()->cookies->set('opticore_device', 'first-device');
        $this->alert->handle(new Login('admin', $this->admin, false));

        request()->cookies->set('opticore_device', 'second-device');
        $this->alert->handle(new Login('admin', $this->admin, false));

        Mail::assertQueued(OrderFlowMail::class, 1);
    });

    it('is quiet for a device it already knows', function () {
        request()->cookies->set('opticore_device', 'first-device');
        $this->alert->handle(new Login('admin', $this->admin, false));
        request()->cookies->set('opticore_device', 'second-device');
        $this->alert->handle(new Login('admin', $this->admin, false));
        Mail::fake();

        $this->alert->handle(new Login('admin', $this->admin, false));

        Mail::assertNothingQueued();
    });

    it('ignores sign-ins that are not staff', function () {
        $this->alert->handle(new Login('web', $this->admin, false));

        expect(DB::connection('admin')->table('admin_known_devices')->count())->toBe(0);
    });
});

describe('a Super Admin changing what another last changed', function () {
    beforeEach(function () {
        $this->guard = app(PreviousEditor::class);
        $this->previous = Admin::factory()->create(['is_super_admin' => false, 'full_access' => true]);
        $this->current = Admin::factory()->create(['is_super_admin' => false, 'full_access' => true]);
        $this->company = Company::factory()->create();
        // The previous Super Admin was the last to change the company.
        $this->actingAs($this->previous, 'admin');
        app(AuditLogger::class)->record($this->company, 'updated', [], ['name' => 'x']);
    });

    function suspendRequest(Company $company): Request
    {
        $route = new Route('POST', 'admin/companies/{company}/suspend', []);
        $route->name('admin.companies.suspend');
        $request = Request::create("admin/companies/{$company->id}/suspend", 'POST');
        $route->bind($request);
        $route->setParameter('company', $company->id);
        $request->setRouteResolver(fn () => $route);

        return $request;
    }

    it('holds the change and asks the previous editor', function () {
        $this->actingAs($this->current, 'admin');

        expect($this->guard->check(suspendRequest($this->company), $this->current))->toBeFalse();

        $permission = EditPermission::query()->firstOrFail();

        expect($permission->status)->toBe('pending')
            ->and($permission->previous_admin_id)->toBe($this->previous->getKey())
            ->and(StaffNotice::query()->where('admin_id', $this->previous->getKey())->count())->toBe(1);
    });

    it('does not ask twice while a request is waiting', function () {
        $this->actingAs($this->current, 'admin');

        $this->guard->check(suspendRequest($this->company), $this->current);
        $this->guard->check(suspendRequest($this->company), $this->current);

        expect(EditPermission::query()->count())->toBe(1);
    });

    it('lets the change through once approved, handing back the permission to use up', function () {
        $this->actingAs($this->current, 'admin');
        $this->guard->check(suspendRequest($this->company), $this->current);
        EditPermission::query()->update(['status' => 'approved']);

        expect($this->guard->check(suspendRequest($this->company), $this->current))->toBeInstanceOf(EditPermission::class);
    });

    it('lets the same person change it again without asking', function () {
        $this->actingAs($this->previous, 'admin');

        expect($this->guard->check(suspendRequest($this->company), $this->previous))->toBeTrue()->and(EditPermission::query()->count())->toBe(0);
    });

    it('never holds back the mother admin', function () {
        $mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);

        expect($this->guard->check(suspendRequest($this->company), $mother))->toBeTrue();
    });

    it('does not ask a previous editor who has been disabled', function () {
        $this->previous->forceFill(['disabled_at' => now()])->save();
        $this->actingAs($this->current, 'admin');

        expect($this->guard->check(suspendRequest($this->company), $this->current))->toBeTrue();
    });

    it('leaves other actions alone', function () {
        $route = new Route('POST', 'admin/blogs', []);
        $route->name('admin.blogs.store');
        $request = Request::create('admin/blogs', 'POST');
        $request->setRouteResolver(fn () => $route);

        expect($this->guard->check($request, $this->current))->toBeTrue();
    });
});

describe('actions that need a written reason', function () {
    afterEach(fn () => ActionReasons::set([]));

    it('keeps only the actions it knows and remembers the choice', function () {
        ActionReasons::set(['admin.invoices.void', 'admin.not.a.real.route']);

        expect(ActionReasons::required())->toBe(['admin.invoices.void']);

        ActionReasons::set(['admin.payroll.salary', 'admin.users.destroy']);

        expect(ActionReasons::required())->toEqualCanonicalizing(['admin.payroll.salary', 'admin.users.destroy']);
    });

    it('can be emptied', function () {
        ActionReasons::set(['admin.invoices.void']);
        ActionReasons::set([]);

        expect(ActionReasons::required())->toBe([]);
    });
});
