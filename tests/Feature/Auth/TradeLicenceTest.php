<?php

use App\Models\Admin;
use App\Models\Company;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
});

function registrationFields(array $extra = []): array
{
    return array_merge([
        'name' => 'Rina Akter',
        'email' => 'rina@example.test',
        'password' => 'Str0ng!Passw0rd#1',
        'password_confirmation' => 'Str0ng!Passw0rd#1',
        'account_type' => 'company',
        'company_name' => 'Green Homes Ltd',
    ], $extra);
}

it('keeps a trade licence uploaded at registration, privately', function () {
    $this->post('/register', registrationFields(['trade_licence' => UploadedFile::fake()->create('licence.pdf', 200, 'application/pdf')]))->assertRedirect();

    $company = User::query()->where('email', 'rina@example.test')->firstOrFail()->company;

    expect($company->trade_licence_path)->not->toBeNull();
    Storage::disk('local')->assertExists($company->trade_licence_path);
});

it('registers without a licence, as it is optional', function () {
    $this->post('/register', registrationFields())->assertRedirect();

    expect(User::query()->where('email', 'rina@example.test')->firstOrFail()->company->trade_licence_path)->toBeNull();
});

it('refuses a licence that is not a PDF or an image, or is too big', function (string $name, string $mime, int $kb) {
    $this->post('/register', registrationFields(['trade_licence' => UploadedFile::fake()->create($name, $kb, $mime)]))->assertSessionHasErrors('trade_licence');

    expect(User::query()->where('email', 'rina@example.test')->exists())->toBeFalse();
})->with([
    'a script' => ['licence.php', 'application/x-php', 10],
    'a huge file' => ['licence.pdf', 'application/pdf', 6000],
]);

it('does not keep a licence for an individual account', function () {
    $this->post('/register', registrationFields(['account_type' => 'individual', 'company_name' => '', 'trade_licence' => UploadedFile::fake()->create('licence.pdf', 100, 'application/pdf')]))->assertRedirect();

    expect(User::query()->where('email', 'rina@example.test')->firstOrFail()->company->trade_licence_path)->toBeNull();
});

describe('on the profile', function () {
    beforeEach(function () {
        $this->company = Company::factory()->create(['phone' => '01700000000', 'address' => 'Old road']);
        $this->client = User::factory()->create(['email_verified_at' => now()]);
        $this->client->forceFill(['company_id' => $this->company->id])->save();
    });

    it('updates the company phone and address', function () {
        $this->actingAs($this->client)->post('/profile/company', ['phone' => '01800000000', 'address' => 'New road 5'])->assertRedirect();

        expect($this->company->refresh()->phone)->toBe('01800000000')->and($this->company->address)->toBe('New road 5');
    });

    it('replaces the licence and removes the old file', function () {
        $this->actingAs($this->client)->post('/profile/company', ['trade_licence' => UploadedFile::fake()->create('one.pdf', 50, 'application/pdf')]);
        $first = $this->company->refresh()->trade_licence_path;

        $this->actingAs($this->client)->post('/profile/company', ['trade_licence' => UploadedFile::fake()->create('two.pdf', 50, 'application/pdf')]);

        expect($this->company->refresh()->trade_licence_path)->not->toBe($first);
        Storage::disk('local')->assertMissing($first);
        Storage::disk('local')->assertExists($this->company->trade_licence_path);
    });

    it('only ever touches the client\'s own company', function () {
        $other = Company::factory()->create(['phone' => '01111111111']);

        $this->actingAs($this->client)->post('/profile/company', ['phone' => '01900000000', 'company_id' => $other->id]);

        expect($other->refresh()->phone)->toBe('01111111111');
    });

    it('is closed to people without a company', function () {
        $loner = User::factory()->create(['email_verified_at' => now(), 'company_id' => null]);

        $this->actingAs($loner)->post('/profile/company', ['phone' => '01900000000'])->assertNotFound();
    });
});

describe('for staff', function () {
    beforeEach(function () {
        $this->company = Company::factory()->create();
        Storage::disk('local')->put('trade-licences/x.pdf', 'pdf');
        $this->company->forceFill(['trade_licence_path' => 'trade-licences/x.pdf'])->save();
    });

    it('lets staff with the companies permission download it', function () {
        $staff = Admin::factory()->withPermissions(['companies'])->create();

        $this->actingAs($staff, 'admin')->get(route('admin.companies.licence', $this->company->id))->assertOk()->assertDownload();
    });

    it('refuses staff without the companies permission', function () {
        $staff = Admin::factory()->withPermissions(['expenses'])->create();

        $this->actingAs($staff, 'admin')->get(route('admin.companies.licence', $this->company->id))->assertForbidden();
    });

    it('hides a company that belongs to another counselor', function () {
        $staff = Admin::factory()->withPermissions(['companies'])->create();
        $this->company->forceFill(['counselor_admin_id' => Admin::factory()->create()->getKey()])->save();

        $this->actingAs($staff, 'admin')->get(route('admin.companies.licence', $this->company->id))->assertNotFound();
    });

    it('gives a clear not found when there is no licence', function () {
        $staff = Admin::factory()->withPermissions(['companies'])->create();
        $this->company->forceFill(['trade_licence_path' => null])->save();

        $this->actingAs($staff, 'admin')->get(route('admin.companies.licence', $this->company->id))->assertNotFound();
    });
});
