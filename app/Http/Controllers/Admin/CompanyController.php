<?php

namespace App\Http\Controllers\Admin;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Company;
use App\Models\Conversation;
use App\Models\Industry;
use App\Models\User;
use App\Support\Clients\ClientCompanies;
use App\Support\Clients\ClientFeatures;
use App\Support\Clients\CompanyMerge;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * Client companies: add and invite, look after, suspend (Tier 2 CLI-21,
 * CLI-24, CLI-25). Gated by the `companies` permission key. Staff without full
 * access see the companies assigned to them and ones nobody has taken yet.
 */
class CompanyController extends Controller
{
    public function tradeLicence(Request $request, Company $company): StreamedResponse
    {
        abort_unless($this->visible($request->user('admin'))->whereKey($company->id)->exists() && $company->trade_licence_path !== null && Storage::disk('local')->exists($company->trade_licence_path), 404);

        // Always a download, never shown in the page.
        return Storage::disk('local')->download($company->trade_licence_path, 'trade-licence-'.Str::slug($company->name).'.'.pathinfo($company->trade_licence_path, PATHINFO_EXTENSION));
    }

    public function index(Request $request): Response
    {
        $search = (string) ($request->validate(['search' => ['nullable', 'string', 'max:80']])['search'] ?? '');
        $admins = Admin::query()->whereNull('disabled_at')->orderBy('name')->get(['id', 'name']);
        $like = '%'.addcslashes($search, '%_\\').'%';

        return Inertia::render('Admin/Companies/Index', [
            'search' => $search,
            'industries' => Industry::query()->orderBy('name')->get(['id', 'name']),
            'features' => collect(ClientFeatures::FEATURES)->map(fn (array $f, string $key): array => ['key' => $key, 'label' => $f['label']])->values()->all(),
            'staff' => $admins->map(fn (Admin $a): array => ['id' => $a->id, 'name' => $a->name])->all(),
            'companies' => $this->visible($request->user('admin'))->with('owner')
                ->when($search !== '', fn (Builder $q) => $q->where(fn (Builder $w) => $w->where('name', 'ilike', $like)->orWhereHas('owner', fn (Builder $o) => $o->where('email', 'ilike', $like))))
                ->orderBy('name')->limit(100)->get()->map(fn (Company $c): array => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'type' => $c->type,
                    'status' => $c->status,
                    'reason' => $c->getAttribute('suspension_reason'),
                    'contact' => $c->owner === null ? null : "{$c->owner->name} · {$c->owner->email}",
                    'counselor_id' => $c->getAttribute('counselor_admin_id'),
                    'disabled_features' => ClientFeatures::disabled($c->id),
                    'has_licence' => $c->trade_licence_path !== null,
                    'billing_name' => $c->getAttribute('billing_name'),
                    'billing_email' => $c->getAttribute('billing_email'),
                    'bin' => $c->getAttribute('bin'),
                ])->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge(['email' => Str::lower((string) $request->input('email'))]);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->whereNull('deleted_at')],
            'company_name' => ['nullable', 'string', 'max:255'],
            'industry' => ['nullable', 'string', 'max:100'],
        ]);

        $user = DB::transaction(function () use ($validated, $request): User {
            // Nobody knows this password: the client sets their own from the emailed link.
            $user = User::create(['name' => $validated['name'], 'email' => $validated['email'], 'password' => Str::password(40)]);
            $user->forceFill(['email_verified_at' => now()])->save();

            $company = ClientCompanies::createFor($user, filled($validated['company_name'] ?? null) ? Company::TYPE_COMPANY : Company::TYPE_INDIVIDUAL, $validated);
            $company->forceFill(['counselor_admin_id' => $request->user('admin')->getKey()])->save();

            return $user;
        });

        try {
            Password::sendResetLink(['email' => $user->email]);
        } catch (Throwable $e) {
            Log::error('Client invitation email failed.', ['user_id' => $user->id, 'message' => $e->getMessage()]);

            return back()->with('error', 'Added, but the invitation email failed. Ask them to use "Forgot password".');
        }

        return back()->with('success', 'Client added. They have an email to set their password.');
    }

    public function assign(Request $request, string $company): RedirectResponse
    {
        $validated = $request->validate(['counselor_admin_id' => ['nullable', 'integer', Rule::exists('admin.admins', 'id')]]);

        $record = $this->find($request, $company);
        $previous = $record->getAttribute('counselor_admin_id');
        $chosen = $validated['counselor_admin_id'] ?? null;
        $record->forceFill(['counselor_admin_id' => $chosen])->save();

        if ($chosen !== null && (int) $chosen !== (int) $previous) {
            $this->introduce($record, Admin::query()->findOrFail($chosen));
        }

        return back();
    }

    public function features(Request $request, string $company): RedirectResponse
    {
        $validated = $request->validate(['disabled' => ['present', 'array'], 'disabled.*' => [Rule::in(array_keys(ClientFeatures::FEATURES))]]);

        $this->find($request, $company)->forceFill(['disabled_features' => json_encode(array_values($validated['disabled']))])->save();

        return back()->with('success', 'Saved.');
    }

    /**
     * A second person who also receives the invoice and payment emails (CLI-03).
     */
    public function billing(Request $request, string $company): RedirectResponse
    {
        $validated = $request->validate(['billing_name' => ['nullable', 'string', 'max:255'], 'billing_email' => ['nullable', 'email', 'max:255'], 'bin' => ['nullable', 'string', 'regex:/^[0-9]{9,13}$/']]);

        $this->find($request, $company)->forceFill(['billing_name' => $validated['billing_name'] ?? null, 'billing_email' => $validated['billing_email'] ?? null, 'bin' => $validated['bin'] ?? null])->save();

        return back()->with('success', 'Billing details saved.');
    }

    public function storeIndustry(Request $request): RedirectResponse
    {
        Industry::create($request->validate(['name' => ['required', 'string', 'max:100', Rule::unique('industries', 'name')]]));

        return back()->with('success', 'Added.');
    }

    public function destroyIndustry(Industry $industry): RedirectResponse
    {
        // (a company keeps the industry as its name, so an industry in use is not removed from under it)
        if (Company::query()->where('industry', $industry->name)->exists()) {
            return back()->with('error', 'That industry is in use by a company. Change those companies first.');
        }

        $industry->delete();

        return back();
    }

    /**
     * Cannot be undone, so only a Super Admin, who types the name to confirm.
     */
    public function merge(Request $request, string $company, CompanyMerge $merger): RedirectResponse
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);

        $validated = $request->validate(['into' => ['required', 'string'], 'confirm_name' => ['required', 'string']]);
        $duplicate = $this->find($request, $company);

        if ($validated['confirm_name'] !== $duplicate->name) {
            return back()->withErrors(['into' => 'The name you typed does not match.']);
        }

        $moved = $merger->merge($duplicate, $this->find($request, $validated['into']));

        return back()->with('success', 'Merged. '.array_sum($moved).' record(s) moved.');
    }

    public function suspend(Request $request, string $company): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);

        $this->find($request, $company)->suspend($validated['reason']);

        return back()->with('success', 'Suspended. Their data is kept.');
    }

    public function reinstate(Request $request, string $company): RedirectResponse
    {
        $this->find($request, $company)->reinstate();

        return back()->with('success', 'Active again.');
    }

    /**
     * The new counselor says hello in the client's chat (COM-11).
     */
    private function introduce(Company $company, Admin $counselor): void
    {
        $client = $company->owner;

        if ($client === null) {
            return;
        }

        $text = strtr((string) config('support.introduction'), ['{counselor}' => $counselor->name, '{client}' => $client->name]);
        $conversation = Conversation::query()->firstOrCreate(['user_id' => $client->id]);
        $message = $conversation->messages()->create(['sender_type' => 'admin', 'sender_id' => $counselor->getKey(), 'message' => $text]);
        $conversation->update(['last_message' => Str::limit($text, 200), 'last_message_at' => now()]);

        rescue(fn () => broadcast(new MessageSent($message)));
    }

    /**
     * @return Builder<Company>
     */
    private function visible(Admin $admin): Builder
    {
        return Company::query()->when(! $admin->isMotherAdmin() && ! $admin->full_access, fn (Builder $q) => $q->where(
            fn (Builder $w) => $w->whereNull('counselor_admin_id')->orWhere('counselor_admin_id', $admin->getKey()),
        ));
    }

    private function find(Request $request, string $company): Company
    {
        return $this->visible($request->user('admin'))->findOrFail($company);
    }
}
