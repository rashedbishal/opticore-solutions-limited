<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AgencyCredential;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The extra items on the "Who Are We?" page. Gated by `portfolios`.
 */
class AgencyCredentialController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Portfolio/Credentials', ['items' => AgencyCredential::query()->orderBy('sort_order')->orderBy('id')->get(['id', 'title', 'body', 'sort_order', 'is_active'])]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate(['title' => ['required', 'string', 'max:150'], 'body' => ['nullable', 'string', 'max:1000'], 'sort_order' => ['nullable', 'integer', 'between:0,999']]);

        AgencyCredential::create($validated + ['sort_order' => $validated['sort_order'] ?? 0]);
        cache()->forget('about.credentials');

        return back()->with('success', 'Added.');
    }

    public function update(Request $request, AgencyCredential $credential): RedirectResponse
    {
        $credential->update($request->validate(['title' => ['sometimes', 'string', 'max:150'], 'body' => ['sometimes', 'nullable', 'string', 'max:1000'], 'is_active' => ['sometimes', 'boolean'], 'sort_order' => ['sometimes', 'integer', 'between:0,999']]));
        cache()->forget('about.credentials');

        return back()->with('success', 'Saved.');
    }

    public function destroy(AgencyCredential $credential): RedirectResponse
    {
        $credential->delete();
        cache()->forget('about.credentials');

        return back()->with('success', 'Removed.');
    }
}
