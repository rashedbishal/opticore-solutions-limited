<?php

use App\Mail\VerificationCodeMail;
use App\Models\EmailVerificationCode;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;

/** Sends a code to the user and returns it from the queued mail. */
function sentCode(User $user): string
{
    $code = null;
    Mail::assertQueued(VerificationCodeMail::class, function (VerificationCodeMail $mail) use (&$code, $user) {
        $code = $mail->code;

        return $mail->hasTo($user->email);
    });

    return $code;
}

beforeEach(function () {
    Mail::fake();
    $this->user = User::factory()->unverified()->create();
});

it('emails a 6-digit code after registration instead of a link', function () {
    $this->post(route('register'), [
        'name' => 'Jane Doe',
        'email' => 'jane@example.com',
        'password' => 'Password123!',
        'password_confirmation' => 'Password123!',
    ]);

    $user = User::where('email', 'jane@example.com')->firstOrFail();

    expect(sentCode($user))->toMatch('/^\d{6}$/');
});

it('stores only a hash of the code', function () {
    $this->user->sendEmailVerificationNotification();

    $code = sentCode($this->user);
    $record = EmailVerificationCode::where('user_id', $this->user->id)->firstOrFail();

    expect($record->code_hash)->not->toBe($code)
        ->and($record->code_hash)->toHaveLength(64);
});

it('verifies the email with the right code', function () {
    Event::fake([Verified::class]);
    $this->user->sendEmailVerificationNotification();
    $code = sentCode($this->user);

    $this->actingAs($this->user)
        ->post(route('verification.code'), ['code' => $code])
        ->assertRedirect('/?verified=1');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeTrue()
        ->and(EmailVerificationCode::count())->toBe(0);
    Event::assertDispatched(Verified::class);
});

it('rejects a wrong code and counts the try', function () {
    $this->user->sendEmailVerificationNotification();

    $this->actingAs($this->user)
        ->post(route('verification.code'), ['code' => '000000'])
        ->assertSessionHasErrors('code');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeFalse()
        ->and(EmailVerificationCode::first()->attempts)->toBe(1);
});

it('locks after five wrong tries even if the right code follows', function () {
    $this->user->sendEmailVerificationNotification();
    $code = sentCode($this->user);
    $wrong = $code === '111111' ? '222222' : '111111';

    foreach (range(1, 5) as $_) {
        $this->actingAs($this->user)->post(route('verification.code'), ['code' => $wrong]);
    }

    $this->actingAs($this->user)
        ->post(route('verification.code'), ['code' => $code])
        ->assertSessionHasErrors('code');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeFalse();
});

it('gives a fresh set of tries with a new code', function () {
    $this->user->sendEmailVerificationNotification();
    EmailVerificationCode::first()->update(['attempts' => 5, 'last_sent_at' => now()->subSeconds(61)]);

    $this->actingAs($this->user)->post(route('verification.send'))->assertSessionHas('status', 'verification-code-sent');

    expect(EmailVerificationCode::first()->attempts)->toBe(0);
});

it('rejects an expired code', function () {
    $this->user->sendEmailVerificationNotification();
    $code = sentCode($this->user);
    $this->travel(11)->minutes();

    $this->actingAs($this->user)
        ->post(route('verification.code'), ['code' => $code])
        ->assertSessionHasErrors('code');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeFalse();
});

it('makes the person wait 60 seconds between codes', function () {
    $this->actingAs($this->user)->post(route('verification.send'))->assertSessionHas('status', 'verification-code-sent');
    Mail::assertQueuedCount(1);

    $this->actingAs($this->user)->post(route('verification.send'))->assertSessionHasErrors('code');
    Mail::assertQueuedCount(1);

    $this->travel(61)->seconds();

    $this->actingAs($this->user)->post(route('verification.send'))->assertSessionHas('status', 'verification-code-sent');
    Mail::assertQueuedCount(2);
});

it('says so when no code was ever sent', function () {
    $this->actingAs($this->user)
        ->post(route('verification.code'), ['code' => '123456'])
        ->assertSessionHasErrors('code');
});

it('only accepts exactly six digits', function () {
    foreach (['12345', '1234567', 'abcdef', ''] as $input) {
        $this->actingAs($this->user)
            ->post(route('verification.code'), ['code' => $input])
            ->assertSessionHasErrors('code');
    }
});

it('does not let one login use the code of another', function () {
    $this->user->sendEmailVerificationNotification();
    $code = sentCode($this->user);
    $other = User::factory()->unverified()->create();

    $this->actingAs($other)->post(route('verification.code'), ['code' => $code])->assertSessionHasErrors('code');

    expect($other->fresh()->hasVerifiedEmail())->toBeFalse();
});

it('keeps working for an old verification link', function () {
    $url = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), ['id' => $this->user->id, 'hash' => sha1($this->user->email)]);

    $this->actingAs($this->user)->get($url)->assertRedirect('/?verified=1');
});
