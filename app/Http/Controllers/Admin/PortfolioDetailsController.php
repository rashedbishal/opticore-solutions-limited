<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Portfolio;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Search details for portfolio items. Gated by the `portfolios` permission.
 */
class PortfolioDetailsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Portfolio/Details', [
            'items' => Portfolio::query()->latest('id')->paginate(30)->through(fn (Portfolio $p): array => [
                'id' => $p->id,
                'title' => $p->title,
                'client_name' => $p->getAttribute('client_name'),
                'show_client_name' => (bool) $p->getAttribute('show_client_name'),
                'keywords' => $p->getAttribute('keywords'),
            ]),
        ]);
    }

    public function update(Request $request, Portfolio $portfolio): RedirectResponse
    {
        $portfolio->forceFill($request->validate([
            'client_name' => ['nullable', 'string', 'max:255'],
            'show_client_name' => ['required', 'boolean'],
            'keywords' => ['nullable', 'string', 'max:500'],
        ]))->save();

        return back()->with('success', 'Saved.');
    }
}
