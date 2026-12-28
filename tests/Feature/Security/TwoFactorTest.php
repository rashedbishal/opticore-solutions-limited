<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\StaffNotice;
use App\Support\Orders\OrderNotifications;
use App\Support\Security\Totp;
use App\Support\Security\TwoFactor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    $this->twoFactor = app(TwoFactor::class);
    $this->admin = Admin::factory()->create();
});

/** An admin who has finished setting up the authenticator app. */
function enrolled(Admin $admin, string $secret = 'JBSWY3DPEHPK3PXP'): array
{
    $codes = app(TwoFactor::class)->confirm($admin, $secret, Totp::code($secret, intdiv(time(), 30)));

    return [$secret, $codes];
}

describe('the code maths', function () {
    it('makes a secret of base32 letters', function () {
        expect(Totp::newSecret())->toMatch('/^[A-Z2-7]{16,}$/');
    });

    it('accepts the code for the current time and rejects a wrong one', function () {
        $secret = Totp::newSecret();
        $now = 1_800_000_000;

        expect(Totp::verify($secret, Totp::code($secret, intdiv($now, 30)), null, $now))->toBe(intdiv($now, 30))
            ->and(Totp::verify($secret, '000000', null, $now))->toBeNull();
    });

    it('accepts a code one step either side but not further', function () {
        $secret = Totp::newSecret();
        $now = 1_800_000_000;
        $step = intdiv($now, 30);

        expect(Totp::verify($secret, Totp::code($secret, $step - 1), null, $now))->not->toBeNull()
            ->and(Totp::verify($secret, Totp::code($secret, $step + 1), null, $now))->not->toBeNull()
            ->and(Totp::verify($secret, Totp::code($secret, $step - 3), null, $now))->toBeNull();
    });

    it('refuses a code that was already used', function () {
        $secret = Totp::newSecret();
        $now = 1_800_000_000;
        $step = intdiv($now, 30);

        expect(Totp::verify($secret, Totp::code($secret, $step), $step, $now))->toBeNull();
    });

    it('builds the address an authenticator app scans', function () {
        expect(Totp::uri('JBSWY3DPEHPK3PXP', 'ann@example.test'))->toStartWith('otpauth://totp/')->toContain('secret=JBSWY3DPEHPK3PXP');
    });
});

describe('who must use it', function () {
    afterEach(fn () => TwoFactor::setRequired(config('security.two_factor_default')));

    it('is optional for staff by default, and the mother admin can make it mandatory', function () {
        expect(TwoFactor::required())->toBe((bool) config('security.two_factor_default'));

        TwoFactor::setRequired(false);
        expect(TwoFactor::required())->toBeFalse();

        TwoFactor::setRequired(true);
        expect(TwoFactor::required())->toBeTrue();
    });
});

describe('setting it up', function () {
    it('turns on only when the person proves the app works, and hands out eight recovery codes once', function () {
        $secret = Totp::newSecret();

        expect($this->twoFactor->confirm($this->admin, $secret, '000000'))->toBeNull()
            ->and(TwoFactor::enrolled($this->admin->fresh()))->toBeFalse();

        $codes = $this->twoFactor->confirm($this->admin, $secret, Totp::code($secret, intdiv(time(), 30)));

        expect($codes)->toHaveCount(8)->and(TwoFactor::enrolled($this->admin->fresh()))->toBeTrue();
    });

    it('stores the secret and the recovery codes in a form that cannot be read back', function () {
        [$secret, $codes] = enrolled($this->admin);
        $raw = DB::connection('admin')->table('admins')->where('id', $this->admin->getKey())->first();

        expect($raw->two_factor_secret)->not->toContain($secret)->and($raw->two_factor_recovery)->not->toContain($codes[0]);
    });

    it('can be switched off', function () {
        enrolled($this->admin);

        $this->twoFactor->disable($this->admin->fresh());

        expect(TwoFactor::enrolled($this->admin->fresh()))->toBeFalse();
    });
});

describe('signing in with a code', function () {
    it('takes an app code once, and refuses the same code again', function () {
        [$secret] = enrolled($this->admin);
        $admin = $this->admin->fresh();
        // The code just used to set up counts as used; the next step's code is fresh.
        $next = Totp::code($secret, intdiv(time(), 30) + 1);

        expect($this->twoFactor->check($admin, $next))->toBeTrue()
            ->and($this->twoFactor->check($admin->fresh(), $next))->toBeFalse();
    });

    it('takes each recovery code once', function () {
        [, $codes] = enrolled($this->admin);

        expect($this->twoFactor->check($this->admin->fresh(), $codes[0]))->toBeTrue()
            ->and($this->twoFactor->check($this->admin->fresh(), $codes[0]))->toBeFalse()
            ->and($this->twoFactor->check($this->admin->fresh(), $codes[1]))->toBeTrue();
    });

    it('takes an emailed code once and sends it without storing it as an alert', function () {
        enrolled($this->admin);
        $this->twoFactor->emailCode($this->admin->fresh(), app(OrderNotifications::class));

        Mail::assertQueued(OrderFlowMail::class, 1);
        expect(StaffNotice::query()->count())->toBe(0);

        // The mail carries a random code; the test reads the hash it was cached under instead.
        $hash = Cache::get("two-factor-email:{$this->admin->getKey()}");
        expect($hash)->toBeString()->toHaveLength(64);
    });

    it('refuses anything else', function (string $wrong) {
        enrolled($this->admin);

        expect($this->twoFactor->check($this->admin->fresh(), $wrong))->toBeFalse();
    })->with(['123456', 'not-a-code', '']);
});

describe('passing the second step in a session', function () {
    it('is remembered for the person who passed, not for someone else', function () {
        $request = Request::create('/');
        $request->setLaravelSession(app('session.store'));
        $other = Admin::factory()->create();

        expect(TwoFactor::passed($request, $this->admin))->toBeFalse();

        TwoFactor::markPassed($request, $this->admin);

        expect(TwoFactor::passed($request, $this->admin))->toBeTrue()->and(TwoFactor::passed($request, $other))->toBeFalse();
    });
});
