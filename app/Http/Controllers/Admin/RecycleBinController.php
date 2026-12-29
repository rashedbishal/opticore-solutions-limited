<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Department;
use App\Models\Designation;
use App\Models\Employee;
use App\Models\EmploymentType;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\PageNumber;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Deleted records that can be brought back (AUD-07). Super Admins only.
 * Records are kept (AUD-10); only a few kinds with no money or legal weight can
 * be removed for good, with a written reason (AUD-09).
 */
class RecycleBinController extends Controller
{
    private const PER_PAGE = 25;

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
        'employee' => [Employee::class, 'Employee', 'full_name'],
        'user' => [User::class, 'Client account', 'name'],
    ];

    /** Kinds that may be erased for good. Money and legal records (invoices, orders, quotations, companies) never can. */
    private const ERASABLE = ['service', 'order_request', 'department', 'designation', 'employment_type'];

    public function index(Request $request): Response
    {
        $this->onlySuper($request);

        $query = fn (string $model): Builder => $this->trashed($model)->when($model === User::class, fn ($q) => $q->where('email', 'not like', 'anonymised-%'));
        $total = 0;

        foreach (self::TYPES as [$model]) {
            $total += $query($model)->count();
        }

        $pages = PageNumber::of($request, $total, self::PER_PAGE);
        $rows = [];

        // The kinds live in two databases, so no one query can sort them: the newest of each kind up to the end of
        // this page are put together, and the page is cut from that.
        foreach (self::TYPES as $type => [$model, $label, $column]) {
            $key = (new $model)->getKeyName();

            // plain rows: a late page reads thousands, and building a model for each is what made it slow
            foreach ($query($model)->orderByDesc('deleted_at')->orderByDesc($key)->limit($pages['page'] * self::PER_PAGE)->toBase()->get(array_unique([$key, $column, 'deleted_at'])) as $record) {
                $rows[] = ['type' => $type, 'id' => (string) $record->{$key}, 'kind' => $label, 'name' => (string) ($record->{$column} ?? $record->{$key}), 'deleted' => (string) $record->deleted_at, 'erasable' => in_array($type, self::ERASABLE, true)];
            }
        }

        usort($rows, fn (array $a, array $b): int => [$b['deleted'], $a['type'], $b['id']] <=> [$a['deleted'], $b['type'], $a['id']]);

        return Inertia::render('Security/RecycleBin', ['records' => array_slice($rows, ($pages['page'] - 1) * self::PER_PAGE, self::PER_PAGE), 'pages' => $pages]);
    }

    public function restore(Request $request, string $type, string $id): RedirectResponse
    {
        $this->onlySuper($request);
        abort_unless(isset(self::TYPES[$type]), 404);

        $record = $this->trashed(self::TYPES[$type][0])->findOrFail($id);

        // A client who deleted their own account has a placeholder email; the real one comes back with them.
        if ($record instanceof User && filled($record->original_email)) {
            $record->forceFill(['email' => $record->original_email, 'original_email' => null]);
        }

        try {
            $record->restore();
        } catch (QueryException) {
            return back()->with('error', 'It cannot be restored because something new now uses the same name or number.');
        }

        return back()->with('success', 'Restored.');
    }

    /**
     * Remove a record for good. It needs a written reason, which stays in the change history.
     */
    public function erase(Request $request, string $type, string $id): RedirectResponse
    {
        $this->onlySuper($request);
        abort_unless(in_array($type, self::ERASABLE, true), 403);
        $reason = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']])['reason'];

        $record = $this->trashed(self::TYPES[$type][0])->findOrFail($id);

        try {
            // Written down only once it really is gone.
            $attributes = $record->getAttributes();
            $record->forceDelete();
            $record->writeAudit('force_deleted', $attributes, [], $reason);
        } catch (QueryException) {
            return back()->with('error', 'Other records still depend on it, so it cannot be erased.');
        }

        return back()->with('success', 'Erased for good.');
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
