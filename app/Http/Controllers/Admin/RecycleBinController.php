<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Department;
use App\Models\Designation;
use App\Models\EmploymentType;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Deleted records that can be brought back (AUD-07). Super Admins only. There
 * is no permanent delete here: records are kept (AUD-10).
 */
class RecycleBinController extends Controller
{
    /** @var array<string, array{0: class-string<Model>, 1: string, 2: string}> type => [model, label, name column] */
    private const TYPES = [
        'company' => [Company::class, 'Client company', 'name'],
        'service' => [Service::class, 'Service', 'name'],
        'order_request' => [OrderRequest::class, 'Order request', 'reference'],
        'quotation' => [Quotation::class, 'Quotation', 'reference'],
        'order' => [ServiceOrder::class, 'Order', 'reference'],
        'invoice' => [Invoice::class, 'Invoice', 'reference'],
        'department' => [Department::class, 'Department', 'name'],
        'designation' => [Designation::class, 'Job title', 'name'],
        'employment_type' => [EmploymentType::class, 'Employment type', 'name'],
    ];

    public function index(Request $request): Response
    {
        $this->onlySuper($request);
        $rows = [];

        foreach (self::TYPES as $type => [$model, $label, $column]) {
            foreach ($this->trashed($model)->latest('deleted_at')->limit(50)->get() as $record) {
                $rows[] = ['type' => $type, 'id' => (string) $record->getKey(), 'kind' => $label, 'name' => (string) ($record->getAttribute($column) ?? $record->getKey()), 'deleted' => (string) $record->getAttribute('deleted_at')];
            }
        }

        usort($rows, fn (array $a, array $b): int => $b['deleted'] <=> $a['deleted']);

        return Inertia::render('Security/RecycleBin', ['records' => $rows]);
    }

    public function restore(Request $request, string $type, string $id): RedirectResponse
    {
        $this->onlySuper($request);
        abort_unless(isset(self::TYPES[$type]), 404);

        $record = $this->trashed(self::TYPES[$type][0])->findOrFail($id);

        try {
            $record->restore();
        } catch (QueryException) {
            return back()->with('error', 'It cannot be restored because something new now uses the same name or number.');
        }

        return back()->with('success', 'Restored.');
    }

    /**
     * @param  class-string<Model>  $model
     * @return Builder<Model>
     */
    private function trashed(string $model): Builder
    {
        // Staff see every company here, so the client company filter is left off.
        return $model::withoutGlobalScopes()->whereNotNull('deleted_at');
    }

    private function onlySuper(Request $request): void
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);
    }
}
