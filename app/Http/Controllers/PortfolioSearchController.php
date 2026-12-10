<?php

namespace App\Http\Controllers;

use App\Models\Portfolio;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Searching the public portfolio by title, client, category and keywords.
 * A client's name is searched and shown only when an admin allowed it.
 */
class PortfolioSearchController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $term = trim((string) ($request->validate(['q' => ['nullable', 'string', 'max:80']])['q'] ?? ''));
        $like = '%'.addcslashes($term, '%_\\').'%';

        $items = mb_strlen($term) < 2 ? collect() : Portfolio::query()->where(fn (Builder $q) => $q
            ->where('title', 'ilike', $like)
            ->orWhere('category', 'ilike', $like)
            ->orWhere('keywords', 'ilike', $like)
            ->orWhere(fn (Builder $c) => $c->where('show_client_name', true)->where('client_name', 'ilike', $like)))
            ->latest('id')->limit(48)->get();

        return Inertia::render('Portfolio/Search', [
            'q' => $term,
            'items' => $items->map(fn (Portfolio $p): array => [
                'id' => $p->id,
                'title' => $p->title,
                'client' => $p->getAttribute('show_client_name') ? $p->getAttribute('client_name') : null,
            ])->values()->all(),
            'meta' => ['title' => 'Search our work', 'ogTitle' => null, 'description' => 'Search the Opticore Solutions portfolio.', 'ogDescription' => null],
        ]);
    }
}
