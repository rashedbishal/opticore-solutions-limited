<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Company;
use App\Models\Concerns\BelongsToCompany;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Test-only tenant table and model: no production table uses the trait yet.
class TenantNote extends Model
{
    use BelongsToCompany;

    protected $table = 'tenant_notes';

    public $timestamps = false;

    protected $guarded = [];
}

beforeEach(function () {
    Schema::create('tenant_notes', function (Blueprint $table) {
        $table->id();
        $table->foreignUlid('company_id')->constrained('companies');
        $table->string('body');
    });

    $this->acme = Company::factory()->create(['name' => 'Acme']);
    $this->globex = Company::factory()->create(['name' => 'Globex']);
    $this->acmeUser = User::factory()->create();
    $this->acmeUser->forceFill(['company_id' => $this->acme->id])->save();
    $this->globexUser = User::factory()->create();
    $this->globexUser->forceFill(['company_id' => $this->globex->id])->save();

    TenantNote::create(['company_id' => $this->acme->id, 'body' => 'acme secret']);
    TenantNote::create(['company_id' => $this->globex->id, 'body' => 'globex secret']);
});

it('shows a signed-in client only their own company rows', function () {
    $this->actingAs($this->acmeUser, 'web');

    expect(TenantNote::pluck('body')->all())->toBe(['acme secret']);
});

it('does not let a client load another company row by id', function () {
    $other = TenantNote::withoutGlobalScopes()->where('company_id', $this->globex->id)->firstOrFail();

    $this->actingAs($this->acmeUser, 'web');

    expect(fn () => TenantNote::findOrFail($other->id))->toThrow(ModelNotFoundException::class);
});

it('does not let a client change or delete another company rows through a query', function () {
    $this->actingAs($this->acmeUser, 'web');

    TenantNote::query()->update(['body' => 'changed']);
    TenantNote::query()->delete();

    $this->app['auth']->guard('web')->logout();

    expect(TenantNote::where('company_id', $this->globex->id)->value('body'))->toBe('globex secret');
});

it('shows a client with no company nothing at all', function () {
    $orphan = User::factory()->create();
    $this->actingAs($orphan, 'web');

    expect(TenantNote::count())->toBe(0);
});

it('does not restrict staff, who are limited by permissions instead', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    expect(TenantNote::count())->toBe(2);
});

it('does not restrict console and queue work', function () {
    expect(TenantNote::count())->toBe(2);
});

it('fills the company from the signed-in client when creating', function () {
    $this->actingAs($this->acmeUser, 'web');

    $note = TenantNote::create(['body' => 'mine']);

    expect($note->company_id)->toBe($this->acme->id);
});

it('keeps a company that was set explicitly by staff', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    $note = TenantNote::create(['company_id' => $this->globex->id, 'body' => 'on behalf']);

    expect($note->company_id)->toBe($this->globex->id);
});

it('refuses to create a tenant record that has no company', function () {
    expect(fn () => TenantNote::create(['body' => 'orphan']))->toThrow(LogicException::class);
});

it('cannot assign a company to a user through mass assignment', function () {
    $user = User::create(['name' => 'X', 'email' => 'x@example.com', 'password' => 'Secret-Pass1!', 'company_id' => $this->acme->id]);

    expect($user->fresh()->company_id)->toBeNull();
});

it('links a user to one company', function () {
    expect($this->acmeUser->company->is($this->acme))->toBeTrue()
        ->and($this->acme->owner->is($this->acmeUser))->toBeTrue();
});

it('suspends and reinstates a company while keeping its data, and audits both', function () {
    $this->acme->suspend('Payment fraud');

    expect($this->acme->fresh()->isSuspended())->toBeTrue()
        ->and($this->acme->fresh()->suspension_reason)->toBe('Payment fraud');

    $this->acme->reinstate();

    $actions = AuditLog::on('pgsql')
        ->where('auditable_type', $this->acme->getMorphClass())
        ->where('auditable_id', $this->acme->id)
        ->oldest('occurred_at')
        ->oldest('id')
        ->pluck('action')
        ->all();

    expect($this->acme->fresh()->isSuspended())->toBeFalse()
        ->and($actions)->toBe(['created', 'updated', 'updated']);
});

it('soft deletes a company into the recycle bin', function () {
    $this->globex->delete();

    expect(Company::count())->toBe(1)
        ->and(Company::withTrashed()->count())->toBe(2);
});
