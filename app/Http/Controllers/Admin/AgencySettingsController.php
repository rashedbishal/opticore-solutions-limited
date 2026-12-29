<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\AgencySettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Numbers a Super Admin can change without a deploy (PRJ-21 and others).
 * Same access as the rest of the configuration section.
 */
class AgencySettingsController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('Admin/Configuration/Agency', [
            'fields' => collect(AgencySettings::FIELDS)->map(fn (array $f, string $key): array => [
                'key' => $key,
                'label' => $f[1],
                'min' => $f[2],
                'max' => $f[3],
                'group' => $f[4],
                'value' => AgencySettings::int($key),
            ])->values()->all(),
            'changes' => AgencySettings::recentChanges(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $rules = [];

        foreach (AgencySettings::FIELDS as $key => $f) {
            $rules['values.'.str_replace('.', '_', $key)] = ['required', 'integer', "min:{$f[2]}", "max:{$f[3]}"];
        }

        $validated = $request->validate(['values' => ['required', 'array']] + $rules);

        // Only what differs from the stored value is written: each write reads and writes the table again.
        $stored = AgencySettings::all();

        foreach (AgencySettings::FIELDS as $key => $f) {
            $value = (int) $validated['values'][str_replace('.', '_', $key)];

            if (($stored[$key] ?? null) !== (string) $value) {
                AgencySettings::set($key, $value);
            }
        }

        return back()->with('success', 'Settings saved.');
    }
}
