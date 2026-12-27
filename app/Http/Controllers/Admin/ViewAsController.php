<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Middleware\ViewAsEmployee;
use App\Models\Employee;
use App\Support\Audit\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ViewAsController extends Controller
{
    public function start(Request $request, Employee $employee, AuditLogger $audit): RedirectResponse
    {
        $viewer = $request->user('admin');
        abort_unless($viewer->isMotherAdmin() || $viewer->full_access, 403);

        $target = $employee->account;
        abort_if($target === null || $target->isMotherAdmin() || $target->full_access || $target->is($viewer), 403, 'You cannot view as this person.');

        // Always logged; the person is not told (SA-10).
        $audit->record($employee, 'viewed_as');
        $request->session()->put(ViewAsEmployee::KEY, $target->getKey());

        return redirect()->route('staff.home');
    }

    public function stop(Request $request, AuditLogger $audit): RedirectResponse
    {
        // (the start is written down, so the end is too)
        $targetId = $request->session()->get(ViewAsEmployee::KEY);
        $employee = $targetId === null ? null : Employee::query()->whereHas('account', fn ($q) => $q->whereKey($targetId))->first();

        if ($employee !== null) {
            $audit->record($employee, 'viewed_as_ended');
        }

        $request->session()->forget(ViewAsEmployee::KEY);

        return redirect()->route('admin.employees.index');
    }
}
