<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TermsVersion;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The general terms that go on every quotation. Gated by `configuration`;
 * publishing a new version is for Super Admins.
 */
class TermsController extends Controller
{
    public function index(Request $request): Response
    {
        $admin = $request->user('admin');

        return Inertia::render('Admin/Configuration/Terms', [
            'versions' => TermsVersion::query()->orderByDesc('version')->get(['version', 'body', 'published_by_name', 'created_at'])
                ->map(fn (TermsVersion $t): array => ['version' => $t->version, 'body' => $t->body, 'by' => $t->published_by_name, 'on' => $t->created_at->toDateString()])->all(),
            'can_publish' => $admin->is_super_admin || $admin->full_access,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $admin = $request->user('admin');
        abort_unless($admin->is_super_admin || $admin->full_access, 403);

        $validated = $request->validate(['body' => ['required', 'string', 'max:20000']]);

        try {
            TermsVersion::create(['version' => (int) TermsVersion::query()->max('version') + 1, 'body' => $validated['body'], 'published_by_name' => $admin->name]);
        } catch (UniqueConstraintViolationException) {
            // Two publishes at the same moment took the same number.
            return back()->with('error', 'Another version was published just now. Check it, then publish again.');
        }

        return back()->with('success', 'Published. Quotations sent from now on carry this version; sent ones keep theirs.');
    }
}
