<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\AdminSections;
use App\Support\ModuleFlags;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Release switches for the admin modules. Mother admin only.
 */
class ModuleFlagController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user('admin')->isMotherAdmin(), 403);

        $modules = collect(AdminSections::all())->flatMap(fn (array $s): array => array_map(
            fn (array $m): array => ['key' => $m['key'], 'label' => $m['label'], 'section' => $s['label'], 'locked' => in_array($m['key'], ModuleFlags::ALWAYS_ON, true) || in_array($m['key'], AdminSections::EXTERNAL_KEYS, true), 'on' => ! ModuleFlags::off($m['key'])],
            $s['modules'],
        ))->values()->all();

        return Inertia::render('Admin/Configuration/Modules', ['modules' => $modules]);
    }

    public function update(Request $request, string $module): RedirectResponse
    {
        abort_unless($request->user('admin')->isMotherAdmin(), 403);
        abort_unless(collect(AdminSections::all())->flatMap(fn (array $s): array => array_column($s['modules'], 'key'))->contains($module), 404);

        // These cannot be switched, so do not answer "Saved" for them.
        abort_if(in_array($module, ModuleFlags::ALWAYS_ON, true) || in_array($module, AdminSections::EXTERNAL_KEYS, true), 422);

        ModuleFlags::set($module, (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled']);

        return back()->with('success', 'Saved.');
    }
}
