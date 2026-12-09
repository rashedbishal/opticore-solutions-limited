<?php

use App\Models\Company;
use App\Models\User;

function registrationPayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'Jane Doe',
        'email' => 'jane@example.com',
        'password' => 'Password123!',
        'password_confirmation' => 'Password123!',
    ], $overrides);
}

it('creates a company for a business client and links the login to it', function () {
    $this->post(route('register'), registrationPayload([
        'account_type' => 'company',
        'company_name' => 'Green Homes Ltd',
        'industry' => 'Real estate',
        'established_year' => 2015,
        'company_address' => 'Gulshan, Dhaka',
        'company_description' => 'Property developer',
        'phone_number' => '+8801700000000',
    ]))->assertRedirect(route('verification.notice'));

    $user = User::where('email', 'jane@example.com')->firstOrFail();
    $company = $user->company;

    expect($company)->not->toBeNull()
        ->and($company->name)->toBe('Green Homes Ltd')
        ->and($company->type)->toBe(Company::TYPE_COMPANY)
        ->and($company->industry)->toBe('Real estate')
        ->and($company->established_year)->toBe(2015)
        ->and($company->phone)->toBe('+8801700000000')
        ->and($company->status)->toBe(Company::STATUS_ACTIVE);
});

it('creates an individual company named after the person when no company details are given', function () {
    $this->post(route('register'), registrationPayload())->assertRedirect(route('verification.notice'));

    $company = User::where('email', 'jane@example.com')->firstOrFail()->company;

    expect($company->type)->toBe(Company::TYPE_INDIVIDUAL)
        ->and($company->name)->toBe('Jane Doe');
});

it('ignores company details for an individual account', function () {
    $this->post(route('register'), registrationPayload([
        'account_type' => 'individual',
        'company_name' => 'Ignored Ltd',
        'industry' => 'Education',
    ]));

    $company = User::where('email', 'jane@example.com')->firstOrFail()->company;

    expect($company->type)->toBe(Company::TYPE_INDIVIDUAL)
        ->and($company->name)->toBe('Jane Doe')
        ->and($company->industry)->toBeNull();
});

it('requires a company name for a business account', function () {
    $this->post(route('register'), registrationPayload(['account_type' => 'company']))
        ->assertSessionHasErrors('company_name');

    expect(User::count())->toBe(0);
});

it('rejects an impossible founding year', function () {
    $this->post(route('register'), registrationPayload(['company_name' => 'X Ltd', 'established_year' => 1500]))
        ->assertSessionHasErrors('established_year');
});

it('creates no company when registration fails', function () {
    $this->post(route('register'), registrationPayload(['email' => 'not-an-email', 'company_name' => 'X Ltd']))
        ->assertSessionHasErrors('email');

    expect(Company::count())->toBe(0);
});

it('does not let the request choose the company a login joins', function () {
    $other = Company::factory()->create(['name' => 'Other Ltd']);

    $this->post(route('register'), registrationPayload(['company_id' => $other->id]));

    expect(User::where('email', 'jane@example.com')->firstOrFail()->company_id)->not->toBe($other->id);
});
