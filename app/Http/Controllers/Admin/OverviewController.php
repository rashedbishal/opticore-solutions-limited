<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Management\Overview;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Gated by the `agency-overview` permission key.
 */
class OverviewController extends Controller
{
    public function index(Request $request, Overview $overview): Response
    {
        return Inertia::render('Admin/Overview/Index', [
            'figures' => $overview->figures(),
            'waiting' => $overview->waiting($request->user('admin')),
        ]);
    }
}
