<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CompanyHoliday;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR: the company holiday calendar. Gated by `attendance`.
 */
class HolidayController extends Controller
{
    public function index(Request $request): Response
    {
        $year = (int) ($request->validate(['year' => ['nullable', 'integer', 'between:2000,2100']])['year'] ?? now()->year);

        return Inertia::render('Admin/Attendance/Holidays', [
            'year' => $year,
            'holidays' => CompanyHoliday::query()->whereYear('holiday_on', $year)->orderBy('holiday_on')->get()->map(fn (CompanyHoliday $h): array => [
                'id' => $h->id,
                'date' => $h->holiday_on->toDateString(),
                'name' => $h->name,
                'is_optional' => $h->is_optional,
            ])->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'holiday_on' => ['required', 'date', Rule::unique('admin.company_holidays', 'holiday_on')],
            'name' => ['required', 'string', 'max:120'],
            'is_optional' => ['boolean'],
        ]);

        CompanyHoliday::create($validated);

        return back()->with('success', 'Holiday added.');
    }

    public function destroy(CompanyHoliday $holiday): RedirectResponse
    {
        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
