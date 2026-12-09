<?php

use App\Models\Company;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

function clientWithCompany(array $attributes = [], array $company = []): User
{
    $user = User::factory()->create(array_merge(['password' => Hash::make('Secret-Pass1!')], $attributes));
    $user->forceFill(['company_id' => Company::factory()->create($company)->id])->save();

    return $user;
}

it('signs in with a username', function () {
    $user = clientWithCompany(['username' => 'green.homes']);

    $this->post(route('login'), ['email' => 'green.homes', 'password' => 'Secret-Pass1!'])->assertRedirect('/');

    $this->assertAuthenticatedAs($user);
});

it('signs in with a username typed in capitals', function () {
    $user = clientWithCompany(['username' => 'green.homes']);

    $this->post(route('login'), ['email' => 'Green.Homes ', 'password' => 'Secret-Pass1!']);

    $this->assertAuthenticatedAs($user);
});

it('still signs in with an email', function () {
    $user = clientWithCompany();

    $this->post(route('login'), ['email' => $user->email, 'password' => 'Secret-Pass1!']);

    $this->assertAuthenticatedAs($user);
});

it('rejects a wrong password for a username', function () {
    clientWithCompany(['username' => 'green.homes']);

    $this->post(route('login'), ['email' => 'green.homes', 'password' => 'nope'])->assertSessionHasErrors('email');

    $this->assertGuest();
});

it('does not sign in a username that does not exist', function () {
    $this->post(route('login'), ['email' => 'ghost', 'password' => 'Secret-Pass1!'])->assertSessionHasErrors('email');

    $this->assertGuest();
});

it('registers with an optional username', function () {
    $this->post(route('register'), [
        'name' => 'Jane Doe',
        'email' => 'jane@example.com',
        'username' => 'Jane_Doe',
        'password' => 'Password123!',
        'password_confirmation' => 'Password123!',
    ])->assertRedirect(route('verification.notice'));

    expect(User::where('email', 'jane@example.com')->value('username'))->toBe('jane_doe');
});

it('rejects a taken or badly formed username at registration', function () {
    clientWithCompany(['username' => 'taken']);

    foreach (['taken', 'TAKEN', 'a', 'has space', 'bad@name', str_repeat('a', 31)] as $username) {
        $this->post(route('register'), [
            'name' => 'Jane Doe',
            'email' => 'jane@example.com',
            'username' => $username,
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertSessionHasErrors('username');
    }

    expect(User::where('email', 'jane@example.com')->exists())->toBeFalse();
});

it('blocks a client whose company is suspended at sign-in, after a correct password', function () {
    $user = clientWithCompany();
    $user->company->suspend('Fraud');

    $this->post(route('login'), ['email' => $user->email, 'password' => 'Secret-Pass1!'])
        ->assertSessionHasErrors(['email' => 'This account has been suspended. Please contact support.']);

    $this->assertGuest();
});

it('does not reveal a suspension to someone with the wrong password', function () {
    $user = clientWithCompany();
    $user->company->suspend('Fraud');

    $this->post(route('login'), ['email' => $user->email, 'password' => 'wrong'])
        ->assertSessionHasErrors(['email' => 'The provided credentials do not match our records.']);
});

it('signs out an already signed-in client on the next request after suspension', function () {
    $user = clientWithCompany();
    $this->actingAs($user);

    $this->get('/')->assertOk();

    $user->company->suspend('Fraud');

    $this->get('/')->assertRedirect(route('login'));
    $this->assertGuest();
});

it('lets the client back in after the company is reinstated', function () {
    $user = clientWithCompany();
    $user->company->suspend('Fraud');
    $user->company->reinstate();

    $this->post(route('login'), ['email' => $user->email, 'password' => 'Secret-Pass1!']);

    $this->assertAuthenticatedAs($user);
});

it('frees the username when an account is deleted', function () {
    $user = clientWithCompany(['username' => 'bye.bye']);
    $this->actingAs($user);

    $this->delete(route('profile.delete'), ['password' => 'Secret-Pass1!']);

    expect(User::withTrashed()->find($user->id)->username)->toBeNull();
});
