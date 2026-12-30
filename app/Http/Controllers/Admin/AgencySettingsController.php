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
    public function edit(Request $request): Response
    {
        $super = $this->isSuper($request);

        return Inertia::render('Admin/Configuration/Agency', [
            'fields' => collect(AgencySettings::FIELDS)->map(fn (array $f, string $key): array => [
                'key' => $key,
                'label' => $f[1],
                'min' => $f[2],
                'max' => $f[3],
                'group' => $f[4],
                'value' => AgencySettings::int($key),
                'locked' => ! $super && in_array($key, AgencySettings::SUPER_ADMIN_ONLY, true),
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

        // Settings that only make sense together (support is open during the day: it ends after it starts; the Team Leader is nudged before the Super Admins are told).
        $rules['values.support_hours_to'][] = 'gt:values.support_hours_from';
        $rules['values.projects_alerts_approval_escalate_days'][] = 'gt:values.projects_alerts_approval_reminder_days';

        // Each setting is named by its label on the screen, not by its column ("values.orders multi service").
        $names = ['values' => 'settings'];

        foreach (AgencySettings::FIELDS as $key => $f) {
            $names['values.'.str_replace('.', '_', $key)] = lcfirst($f[1]);
        }

        $validated = $request->validate(['values' => ['required', 'array']] + $rules, [
            'values.support_hours_to.gt' => 'Support must end later in the day than it starts.',
            'values.projects_alerts_approval_escalate_days.gt' => 'Telling the Super Admins must wait longer than nudging the Team Leader: use more days than the nudge.',
        ], $names);

        // Only what differs from the stored value is written: each write reads and writes the table again.
        $stored = AgencySettings::all();
        $super = $this->isSuper($request);
        $changes = [];

        foreach (AgencySettings::FIELDS as $key => $f) {
            $value = (int) $validated['values'][str_replace('.', '_', $key)];

            if (! $super && in_array($key, AgencySettings::SUPER_ADMIN_ONLY, true)) {
                // refused before anything is saved, so a form is never half applied
                abort_if($value !== AgencySettings::int($key), 403);

                continue;
            }

            if (($stored[$key] ?? null) !== (string) $value) {
                $changes[$key] = $value;
            }
        }

        foreach ($changes as $key => $value) {
            AgencySettings::set($key, $value);
        }

        return back()->with('success', 'Settings saved.');
    }

    private function isSuper(Request $request): bool
    {
        $admin = $request->user('admin');

        return $admin->isMotherAdmin() || $admin->full_access;
    }
}
