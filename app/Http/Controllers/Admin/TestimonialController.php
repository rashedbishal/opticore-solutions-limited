<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Testimonial;
use App\Support\ConcurrentEdit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class TestimonialController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Testimonial/Index', [
            'testimonials' => Testimonial::orderBy('sort_order')->orderBy('id')
                ->paginate(10)
                ->through(fn (Testimonial $t) => [
                    'id' => $t->id,
                    'name' => $t->name,
                    'company' => $t->company,
                    'role' => $t->role,
                    'description' => $t->description,
                    'sort_order' => $t->sort_order,
                    'is_active' => $t->is_active,
                    'version' => ConcurrentEdit::version($t),
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Admin/Testimonial/Create');
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'company' => ['required', 'string', 'max:100'],
            'role' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:150'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        Testimonial::create($validated);
        Cache::forget('home.testimonials');
        Cache::forget(Testimonial::NEW_HOME_CACHE_KEY);

        return redirect()->route('admin.testimonials.index')->with('success', 'Testimonial created.');
    }

    public function edit(Testimonial $testimonial): Response
    {
        return Inertia::render('Admin/Testimonial/Edit', [
            'testimonial' => [
                'id' => $testimonial->id,
                'name' => $testimonial->name,
                'company' => $testimonial->company,
                'role' => $testimonial->role,
                'description' => $testimonial->description,
                'sort_order' => $testimonial->sort_order,
                'is_active' => $testimonial->is_active,
                'version' => ConcurrentEdit::version($testimonial),
            ],
        ]);
    }

    public function update(Request $request, Testimonial $testimonial): RedirectResponse
    {
        ConcurrentEdit::guard($request, $testimonial);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'company' => ['required', 'string', 'max:100'],
            'role' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:150'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ]);

        $testimonial->update($validated);
        Cache::forget('home.testimonials');
        Cache::forget(Testimonial::NEW_HOME_CACHE_KEY);

        return redirect()->route('admin.testimonials.index')->with('success', 'Testimonial updated.');
    }

    public function destroy(Testimonial $testimonial): RedirectResponse
    {
        $testimonial->delete();
        Cache::forget('home.testimonials');
        Cache::forget(Testimonial::NEW_HOME_CACHE_KEY);

        return back()->with('success', 'Testimonial deleted.');
    }
}
