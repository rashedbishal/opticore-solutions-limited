<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function requestService(): Service
{
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => 'video-editing']);
    $service->fields()->create(['key' => 'platform', 'label' => 'Platform', 'type' => 'choice', 'required' => true, 'position' => 0, 'options' => [['value' => 'ig', 'label' => 'Instagram'], ['value' => 'yt', 'label' => 'YouTube']]]);
    $service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 1]);
    $service->publishForm();

    return $service;
}

function draftFor(Company $company, Service $service, array $answers): OrderDraft
{
    return OrderDraft::withoutGlobalScopes()->create([
        'company_id' => $company->id,
        'service_id' => $service->id,
        'service_form_version_id' => $service->latestFormVersion()->id,
        'answers' => $answers,
        'last_saved_at' => now(),
        'expires_at' => now()->addDays(30),
    ]);
}

beforeEach(function () {
    $this->company = Company::factory()->create(['name' => 'Green Homes Ltd']);
    $this->client = User::factory()->create();
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->service = requestService();
});

it('sends a finished draft as a request and removes the draft', function () {
    $draft = draftFor($this->company, $this->service, ['platform' => 'ig', 'brief' => 'Launch reel']);

    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft))->assertRedirect();

    $request = OrderRequest::firstOrFail();

    expect($request->reference)->toBe('REQ-'.now()->year.'-00001')
        ->and($request->status)->toBe('new')
        ->and($request->company_id)->toBe($this->company->id)
        ->and($request->answers)->toEqual(['platform' => 'ig', 'brief' => 'Launch reel'])
        ->and($request->service_form_version_id)->toBe($this->service->latestFormVersion()->id)
        ->and($request->submitted_by_user_id)->toBe($this->client->id)
        ->and($request->is_quick_response)->toBeFalse()
        ->and(OrderDraft::count())->toBe(0);
});

it('flags a quick response', function () {
    $draft = draftFor($this->company, $this->service, ['platform' => 'ig', 'brief' => 'x']);

    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft), ['quick_response' => true]);

    expect(OrderRequest::firstOrFail()->is_quick_response)->toBeTrue();
});

it('will not send a draft with required answers missing', function () {
    $draft = draftFor($this->company, $this->service, ['platform' => 'ig']);

    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft))->assertSessionHasErrors();

    expect(OrderRequest::count())->toBe(0)
        ->and(OrderDraft::count())->toBe(1);
});

it('treats a form that was updated meanwhile as missing answers to fill in', function () {
    $draft = draftFor($this->company, $this->service, ['platform' => 'yt', 'brief' => 'x']);
    $this->service->fields()->where('key', 'platform')->update(['options' => json_encode([['value' => 'ig', 'label' => 'Instagram']])]);
    $this->service->publishForm();

    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft))->assertSessionHasErrors();

    expect(OrderRequest::count())->toBe(0);
});

it('numbers requests one after another within the year', function () {
    foreach ([1, 2] as $_) {
        $draft = draftFor($this->company, $this->service, ['platform' => 'ig', 'brief' => 'x']);
        $this->actingAs($this->client)->post(route('order-drafts.submit', $draft));
    }

    expect(OrderRequest::orderBy('submitted_at')->orderBy('reference')->pluck('reference')->all())
        ->toBe(['REQ-'.now()->year.'-00001', 'REQ-'.now()->year.'-00002']);
});

it('never lets another company send, see or read a request', function () {
    $draft = draftFor($this->company, $this->service, ['platform' => 'ig', 'brief' => 'x']);
    $stranger = User::factory()->create();
    $stranger->forceFill(['company_id' => Company::factory()->create()->id])->save();

    $this->actingAs($stranger)->post(route('order-drafts.submit', $draft))->assertNotFound();

    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft));
    $request = OrderRequest::firstOrFail();

    $this->actingAs($stranger)->get(route('order-requests.show', $request))->assertNotFound();
    $this->actingAs($stranger)->get(route('order-requests.index'))->assertInertia(fn (Assert $page) => $page->has('requests', 0));
});

it('shows the client their request with the questions and answers', function () {
    $draft = draftFor($this->company, $this->service, ['platform' => 'yt', 'brief' => 'Launch reel']);
    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft));
    $request = OrderRequest::firstOrFail();

    $this->actingAs($this->client)->get(route('order-requests.show', $request))
        ->assertInertia(fn (Assert $page) => $page
            ->component('OrderRequests/Show')
            ->where('summary.0', ['label' => 'Platform', 'answer' => 'YouTube', 'file' => null])
            ->where('summary.1', ['label' => 'Brief', 'answer' => 'Launch reel', 'file' => null])
            ->where('request.counselor', null));
});

it('keeps requests away from guests and unverified clients', function () {
    $this->get(route('order-requests.index'))->assertRedirect(route('login'));

    $unverified = User::factory()->unverified()->create();
    $this->actingAs($unverified)->get(route('order-requests.index'))->assertRedirect(route('verification.notice'));
});

describe('staff', function () {
    beforeEach(function () {
        $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create(['name' => 'Sadia']);
        $draft = draftFor($this->company, $this->service, ['platform' => 'ig', 'brief' => 'x']);
        $this->actingAs($this->client)->post(route('order-drafts.submit', $draft), ['quick_response' => true]);
        $this->request = OrderRequest::firstOrFail();
        auth('web')->logout();
    });

    it('lists requests for staff with the permission, quick responses first', function () {
        $this->actingAs($this->counselor, 'admin')->get(route('admin.order-requests.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/OrderRequest/Index')
                ->where('requests.0.company', 'Green Homes Ltd')
                ->where('requests.0.is_quick_response', true));
    });

    it('keeps the screens away from guests and from staff without the permission', function () {
        auth('admin')->logout();
        $this->get(route('admin.order-requests.index'))->assertRedirect(route('admin.login'));

        $other = Admin::factory()->withPermissions(['blogs'])->create();
        $this->actingAs($other, 'admin')->get(route('admin.order-requests.index'))->assertForbidden();
        $this->actingAs($other, 'admin')->get(route('admin.order-requests.show', $this->request))->assertForbidden();
        $this->actingAs($other, 'admin')->post(route('admin.order-requests.assign', $this->request), ['admin_id' => $this->counselor->id])->assertForbidden();
    });

    it('assigns a counselor and records it', function () {
        $this->actingAs($this->counselor, 'admin')
            ->post(route('admin.order-requests.assign', $this->request), ['admin_id' => $this->counselor->id])
            ->assertSessionHas('success');

        $fresh = OrderRequest::withoutGlobalScopes()->find($this->request->id);

        expect($fresh->status)->toBe('assigned')
            ->and($fresh->counselor_admin_id)->toBe($this->counselor->id)
            ->and($fresh->counselor_name)->toBe('Sadia')
            ->and($fresh->assigned_at)->not->toBeNull();

        $log = AuditLog::on('pgsql')->where('auditable_id', $this->request->id)->where('action', 'updated')->firstOrFail();

        expect($log->actor_type)->toBe('admin')
            ->and($log->new_values['counselor_name'])->toBe('Sadia');
    });

    it('lets the client see who their counselor is', function () {
        $this->actingAs($this->counselor, 'admin')->post(route('admin.order-requests.assign', $this->request), ['admin_id' => $this->counselor->id]);
        auth('admin')->logout();

        $this->actingAs($this->client, 'web')->get(route('order-requests.show', $this->request))
            ->assertInertia(fn (Assert $page) => $page->where('request.counselor', 'Sadia'));
    });

    it('refuses someone who is not a counselor', function () {
        $notCounselor = Admin::factory()->withPermissions(['blogs'])->create();

        $this->actingAs($this->counselor, 'admin')
            ->post(route('admin.order-requests.assign', $this->request), ['admin_id' => $notCounselor->id])
            ->assertSessionHasErrors('admin_id');

        $this->actingAs($this->counselor, 'admin')
            ->post(route('admin.order-requests.assign', $this->request), ['admin_id' => 999999])
            ->assertSessionHasErrors('admin_id');

        expect(OrderRequest::withoutGlobalScopes()->find($this->request->id)->status)->toBe('new');
    });

    it('offers only counselors to choose from', function () {
        Admin::factory()->withPermissions(['blogs'])->create(['name' => 'Blogger']);

        $this->actingAs($this->counselor, 'admin')->get(route('admin.order-requests.show', $this->request))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/OrderRequest/Show')
                ->where('counselors', fn ($list) => collect($list)->pluck('name')->contains('Sadia') && ! collect($list)->pluck('name')->contains('Blogger')));
    });
});
