<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\RedirectResponse;

class ServiceController extends Controller
{
    /**
     * An old service page's address (/video-editing) leads to that service on /services.
     */
    public function legacy(string $slug): RedirectResponse
    {
        abort_unless(Category::where('slug', $slug)->where('is_active', true)->exists(), 404);

        return redirect()->route('startServicesOpen', ['category' => $slug], 301);
    }
}
