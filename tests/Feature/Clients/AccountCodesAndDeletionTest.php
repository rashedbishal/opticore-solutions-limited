<?php

use App\Mail\VerificationCodeMail;
use App\Models\Admin;
use App\Models\EmailVerificationCode;
use App\Models\StaffNotice;
use App\Models\User;
use App\Support\Clients\DataDeletion;
use App\Support\Clients\EmailVerificationCodes;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
    $this->codes = app(EmailVerificationCodes::class);
    $this->user = User::factory()->create(['email_verified_at' => null]);
});

afterEach(fn () => Carbon::setTestNow());

/** The code just emailed, read from the queued mail. */
function emailedCode(): string
{
    $code = null;
    Mail::assertQueued(VerificationCodeMail::class, function (VerificationCodeMail $mail) use (&$code): bool {
        $code = $mail->code;

        return true;
    });

    return $code;
}

describe('email codes', function () {
    it('sends a code of the set length, and keeps only a hash of it', function () {
        expect($this->codes->send($this->user))->toBe(0);

        $code = emailedCode();

        expect($code)->toMatch('/^\d{'.config('email_verification.length').'}$/')->and(EmailVerificationCode::query()->value('code_hash'))->not->toContain($code);
    });

    it('makes the person wait before another is sent, then allows it', function () {
        $this->codes->send($this->user);

        expect($this->codes->send($this->user))->toBeGreaterThan(0)->and($this->codes->secondsUntilResend($this->user))->toBeLessThanOrEqual((int) config('email_verification.resend_seconds'));
        Mail::assertQueued(VerificationCodeMail::class, 1);

        Carbon::setTestNow(now()->addSeconds((int) config('email_verification.resend_seconds') + 1));

        expect($this->codes->send($this->user))->toBe(0);
        Mail::assertQueued(VerificationCodeMail::class, 2);
    });

    it('verifies the right code once, and then it is gone', function () {
        $this->codes->send($this->user);
        $code = emailedCode();

        expect($this->codes->verify($this->user, " {$code} "))->toBe(EmailVerificationCodes::VERIFIED)
            ->and($this->user->refresh()->email_verified_at)->not->toBeNull()
            ->and($this->codes->verify($this->user, $code))->toBe(EmailVerificationCodes::MISSING);
    });

    it('counts wrong tries and locks after the limit, even for the right code', function () {
        $this->codes->send($this->user);
        $code = emailedCode();
        $limit = (int) config('email_verification.max_attempts');
        $wrong = $code === '000000' ? '111111' : '000000';

        foreach (range(1, $limit - 1) as $i) {
            expect($this->codes->verify($this->user, $wrong))->toBe(EmailVerificationCodes::INVALID);
        }

        expect($this->codes->verify($this->user, $wrong))->toBe(EmailVerificationCodes::LOCKED)->and($this->codes->verify($this->user, $code))->toBe(EmailVerificationCodes::LOCKED);
    });

    it('expires after the set minutes', function () {
        $this->codes->send($this->user);
        $code = emailedCode();

        Carbon::setTestNow(now()->addMinutes((int) config('email_verification.ttl_minutes') + 1));

        expect($this->codes->verify($this->user, $code))->toBe(EmailVerificationCodes::EXPIRED);
    });

    it('says missing when no code was ever sent', function () {
        expect($this->codes->verify($this->user, '123456'))->toBe(EmailVerificationCodes::MISSING);
    });

    it('starts the tries again with a fresh code', function () {
        $this->codes->send($this->user);
        $this->codes->verify($this->user, 'wrong1');
        Carbon::setTestNow(now()->addSeconds((int) config('email_verification.resend_seconds') + 1));

        $this->codes->send($this->user);

        expect((int) EmailVerificationCode::query()->value('attempts'))->toBe(0);
    });
});

describe('asking for data to be deleted', function () {
    beforeEach(function () {
        $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
        $this->deletion = app(DataDeletion::class);
        $this->client = User::factory()->create(['email_verified_at' => now(), 'phone_number' => '+8801700000000', 'address' => 'Road 5']);
    });

    it('is one request at a time, and tells the Super Admins', function () {
        $this->deletion->request($this->client, 'leaving');

        expect(StaffNotice::query()->where('admin_id', $this->boss->getKey())->count())->toBe(1)
            ->and(fn () => $this->deletion->request($this->client, 'again'))->toThrow(ValidationException::class);
    });

    it('is anonymised by a Super Admin: personal details go, the account is closed and signed out', function () {
        $this->deletion->request($this->client, null);
        $id = DB::table('data_deletion_requests')->value('id');
        $token = $this->client->createToken('phone');

        $this->deletion->anonymise($id, $this->boss);

        $gone = User::withTrashed()->findOrFail($this->client->id);

        expect($gone->name)->toBe("Former client {$gone->id}")->and($gone->phone_number)->toBeNull()->and($gone->address)->toBeNull()
            ->and($gone->trashed())->toBeTrue()->and($gone->tokens()->count())->toBe(0)
            ->and(DB::table('data_deletion_requests')->where('id', $id)->value('status'))->toBe('done');
    });

    it('is decided by a Super Admin only, and only while waiting', function () {
        $this->deletion->request($this->client, null);
        $id = DB::table('data_deletion_requests')->value('id');
        $staff = Admin::factory()->withPermissions(['companies'])->create();

        expect(fn () => $this->deletion->anonymise($id, $staff))->toThrow(ValidationException::class);

        $this->deletion->anonymise($id, $this->boss);

        expect(fn () => $this->deletion->anonymise($id, $this->boss))->toThrow(ValidationException::class);
    });

    it('can be refused with a note, leaving the client as they are', function () {
        $this->deletion->request($this->client, null);
        $id = DB::table('data_deletion_requests')->value('id');

        $this->deletion->refuse($id, 'Open invoice', $this->boss);

        expect(DB::table('data_deletion_requests')->where('id', $id)->value('status'))->toBe('refused')->and($this->client->refresh()->phone_number)->toBe('+8801700000000');
    });
});
