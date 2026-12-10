<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Management\Overview;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Gated by the `agency-overview` permission key.
 */
class OverviewController extends Controller
{
    public function hide(Request $request): RedirectResponse
    {
        $validated = $request->validate(['hidden' => ['present', 'array', 'max:30'], 'hidden.*' => ['string', 'max:60']]);

        $request->user('admin')->forceFill(['overview_hidden' => json_encode(array_values($validated['hidden']))])->save();

        return back();
    }

    public function index(Request $request, Overview $overview): Response
    {
        return Inertia::render('Admin/Overview/Index', [
            'figures' => $overview->figures(),
            'hidden' => (array) json_decode((string) $request->user('admin')->getAttribute('overview_hidden'), true),
            'waiting' => $overview->waiting($request->user('admin')),
        ]);
    }
}
