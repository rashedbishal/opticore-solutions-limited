<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Industry;
use App\Models\User;
use App\Support\Clients\ClientCompanies;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Auth/Register', [
            // Suggestions only: a client may type something else.
            'industries' => Industry::query()->orderBy('name')->pluck('name')->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        // Normalize before validating (not just an assertion) so that e.g.
        // "Jane@Example.com" is silently treated as "jane@example.com"
        // instead of colliding — case-sensitively — with an existing
        // lowercase row and creating a duplicate account for the same
        // address. See SocialController for the matching normalization on
        // the social-login side.
        $request->merge([
            'email' => Str::lower((string) $request->input('email')),
            'username' => filled($request->input('username')) ? Str::lower(trim((string) $request->input('username'))) : null,
        ]);

        $request->validate([
            // Letters (any language) plus combining marks — Bengali/Devanagari
            // etc. names commonly combine a base letter (\p{L}) with a
            // dependent vowel sign (\p{M}), e.g. "জেন" is জ (L) + ে (M) + ন (L)
            // — spaces, dots, and hyphens only. No digits or other symbols.
            'name' => ['required', 'string', 'max:255', 'regex:/^[\p{L}\p{M}\s.-]+$/u'],
            'email' => [
                'required', 'string', 'email', 'max:255',
                Rule::unique('users')->whereNull('deleted_at'),
            ],
            // Optional sign-in name: lowercase letters, digits, dot, dash, underscore.
            'username' => ['nullable', 'string', 'min:3', 'max:30', 'regex:/^[a-z0-9._-]+$/', Rule::unique('users', 'username')],
            'phone_number' => ['nullable', 'string', 'max:20', 'regex:/^\+[1-9]\d{1,14}$/'],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
            // Every client belongs to a company; an individual is a company
            // of one with fewer fields. Without a company name the account is
            // an individual, so older clients of this endpoint keep working.
            'account_type' => ['nullable', Rule::in([Company::TYPE_COMPANY, Company::TYPE_INDIVIDUAL])],
            'company_name' => ['nullable', 'required_if:account_type,'.Company::TYPE_COMPANY, 'string', 'max:255'],
            'industry' => ['nullable', 'string', 'max:100'],
            'established_year' => ['nullable', 'integer', 'min:1800', 'max:'.now()->year],
            'company_address' => ['nullable', 'string', 'max:1000'],
            'company_description' => ['nullable', 'string', 'max:2000'],
            'trade_licence' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $type = filled($request->input('company_name')) && $request->input('account_type') !== Company::TYPE_INDIVIDUAL
            ? Company::TYPE_COMPANY
            : Company::TYPE_INDIVIDUAL;

        $user = DB::transaction(function () use ($request, $type) {
            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'username' => $request->username,
                'phone_number' => $request->phone_number,
                'password' => $request->password,
            ]);

            $company = ClientCompanies::createFor($user, $type, $request->only([
                'company_name', 'industry', 'established_year', 'company_address', 'company_description',
            ]), $request->phone_number);

            // Optional: kept as given, never shown to other clients (CLI-04, CLI-05).
            if ($type === Company::TYPE_COMPANY && $request->hasFile('trade_licence')) {
                $company->update(['trade_licence_path' => $request->file('trade_licence')->store('trade-licences', 'local')]);
            }

            return $user;
        });

        try {
            event(new Registered($user));
        } catch (\Exception $e) {
            Log::error('Verification email failed after registration.', [
                'user_id' => $user->id,
                'message' => $e->getMessage(),
            ]);
        }

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('verification.notice');
    }
}
