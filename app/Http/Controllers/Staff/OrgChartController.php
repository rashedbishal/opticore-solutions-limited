<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Who reports to whom (HR-23). Names and job titles only.
 */
class OrgChartController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Staff/OrgChart', [
            'people' => Employee::query()->whereIn('status', ['active', 'offboarding'])->with(['department', 'designation'])->orderBy('full_name')->get()->map(fn (Employee $e): array => [
                'id' => $e->id,
                'manager_id' => $e->reports_to_employee_id,
                'name' => $e->full_name,
                'title' => data_get($e, 'designation.name') ?? '—',
                'department' => data_get($e, 'department.name') ?? '—',
            ])->all(),
        ]);
    }
}
