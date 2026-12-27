<?php

namespace App\Support\Finance;

use App\Models\Company;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\OrderRefund;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\Service;
use App\Models\ServiceOrder;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Money received and direct project costs, grouped five ways (FIN-16). Income
 * counts when it arrives (FIN-06); staff time is not a project cost (FIN-07).
 * In BDT, worked out like the books: foreign payments at the invoice's rate, VAT left out of income.
 */
class ProfitBreakdown
{
    /**
     * @return array<string, array<int, array{name: string, income: string, cost: string, profit: string}>>
     */
    public function for(string $from, string $to): array
    {
        $events = $this->events($from, $to);
        $projects = Project::withoutGlobalScopes()->get()->keyBy('service_order_id');
        $orders = ServiceOrder::withoutGlobalScopes()->with(['quotation' => fn ($q) => $q->withoutGlobalScopes()])->whereIn('id', $events->pluck('order'))->get()->keyBy('id');
        $requests = OrderRequest::withoutGlobalScopes()->whereIn('id', $orders->map(fn (ServiceOrder $o) => $o->quotation?->order_request_id)->filter())->pluck('service_id', 'id');
        $services = Service::withTrashed()->pluck('name', 'id');
        $companies = Company::query()->withTrashed()->pluck('name', 'id');
        $employees = Employee::query()->withTrashed()->pluck('full_name', 'id');
        $departments = Department::query()->pluck('name', 'id');
        $splits = DB::table('revenue_splits')->get()->groupBy('project_id');
        $subDepartments = DB::table('sub_projects')->pluck('department_id', 'id');

        $totals = ['service' => [], 'client' => [], 'manager' => [], 'month' => [], 'department' => []];
        $add = function (string $view, string $name, BigDecimal $income, BigDecimal $cost) use (&$totals): void {
            $row = $totals[$view][$name] ?? [BigDecimal::zero(), BigDecimal::zero()];
            $totals[$view][$name] = [$row[0]->plus($income), $row[1]->plus($cost)];
        };

        foreach ($events as $event) {
            $order = $orders->get($event['order']);
            $project = $projects->get($event['order']);
            $serviceId = $order === null ? null : $requests->get($order->quotation?->order_request_id);
            [$income, $cost] = [$event['income'], $event['cost']];

            $add('service', (string) ($services[$serviceId] ?? 'No service'), $income, $cost);
            $add('client', (string) ($companies[$order?->company_id] ?? 'Not a client'), $income, $cost);
            $add('manager', (string) ($employees[$project?->pm_employee_id] ?? 'No manager'), $income, $cost);
            $add('month', $event['month'], $income, $cost);

            $left = [$income, $cost];
            $allocation = $project === null ? null : app(RevenueAllocations::class)->current($project->id);
            $orderTotal = BigDecimal::of((string) ($order->total ?? 0));

            // A saved sub-project allocation wins over the older department percentages.
            if ($allocation !== null && $orderTotal->isPositive()) {
                foreach ($allocation['lines'] as $line) {
                    $share = fn (BigDecimal $amount): BigDecimal => $amount->multipliedBy((string) $line->amount)->dividedBy($orderTotal, 2, RoundingMode::Down);
                    $add('department', (string) ($departments[$subDepartments[$line->sub_project_id] ?? 0] ?? '?'), $share($income), $share($cost));
                    $left = [$left[0]->minus($share($income)), $left[1]->minus($share($cost))];
                }
            }

            foreach ($allocation !== null ? [] : ($splits->get($project?->id) ?? []) as $split) {
                $part = fn (BigDecimal $amount): BigDecimal => $amount->multipliedBy((int) $split->percent)->dividedBy(100, 2, RoundingMode::Down);
                $add('department', (string) ($departments[$split->department_id] ?? '?'), $part($income), $part($cost));
                $left = [$left[0]->minus($part($income)), $left[1]->minus($part($cost))];
            }

            // What no split covers, including rounding, stays visible.
            if (! $left[0]->isZero() || ! $left[1]->isZero()) {
                $add('department', 'Not split', $left[0], $left[1]);
            }
        }

        return array_map(fn (array $rows): array => collect($rows)->map(fn (array $row, string $name): array => [
            'name' => $name,
            'income' => (string) $row[0]->toScale(2),
            'cost' => (string) $row[1]->toScale(2),
            'profit' => (string) $row[0]->minus($row[1])->toScale(2),
        ])->sortByDesc(fn (array $row): float => (float) $row['profit'])->values()->all(), $totals);
    }

    /**
     * One entry for each payment, refund and project expense in the period.
     *
     * @return Collection<int, array{order: string|null, month: string, income: BigDecimal, cost: BigDecimal}>
     */
    private function events(string $from, string $to): Collection
    {
        $zero = BigDecimal::zero();
        $event = fn (?string $order, string $date, BigDecimal $income, BigDecimal $cost): array => ['order' => $order, 'month' => substr($date, 0, 7), 'income' => $income, 'cost' => $cost];

        // Income is worked out as the books do (BookKeeping): a payment in a foreign currency at the invoice's own
        // rate, and without the VAT in it (VAT is not income).
        $payments = InvoicePayment::withoutGlobalScopes()->with(['invoice' => fn ($q) => $q->withoutGlobalScopes()])->whereBetween('received_on', [$from, $to])->get()
            ->map(function (InvoicePayment $p) use ($event, $zero): ?array {
                $invoice = $p->invoice;

                if ($invoice === null) {
                    return null;
                }

                $rate = $invoice->currency === 'BDT' ? BigDecimal::one() : BigDecimal::of((string) ($invoice->getAttribute('exchange_rate') ?? '0'));

                if ($rate->isLessThanOrEqualTo(0)) {
                    return null; // (no rate was entered: the books leave it for the accountant too)
                }

                $total = BigDecimal::of($p->amount)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp)->plus(BigDecimal::of($p->tax_withheld)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp));
                $vat = BigDecimal::of($invoice->amount)->isZero() ? $zero : $total->multipliedBy($invoice->vat_amount)->dividedBy($invoice->amount, 2, RoundingMode::HalfUp);

                return $event($invoice->service_order_id, (string) $p->received_on, $total->minus($vat), $zero);
            })->filter();

        $refunds = OrderRefund::query()->whereBetween('refunded_on', [$from, $to])->get();
        $currencies = ServiceOrder::withoutGlobalScopes()->whereIn('id', $refunds->pluck('service_order_id'))->pluck('currency', 'id');
        $rates = Invoice::withoutGlobalScopes()->whereIn('service_order_id', $refunds->pluck('service_order_id'))->whereNotNull('exchange_rate')->orderBy('issued_at')->pluck('exchange_rate', 'service_order_id');
        $refunds = $refunds->map(function (OrderRefund $r) use ($event, $zero, $currencies, $rates): ?array {
            $currency = $currencies[$r->service_order_id] ?? null;
            $rate = $currency === 'BDT' ? '1' : ($rates[$r->service_order_id] ?? null);

            return $currency === null || $rate === null ? null : $event($r->service_order_id, $r->refunded_on->toDateString(), $zero->minus(BigDecimal::of($r->amount)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp)), $zero);
        })->filter();

        $expenses = Expense::query()->whereNotNull('project_id')->whereIn('status', ['approved', 'reimbursed'])->whereBetween('spent_on', [$from, $to])->get();
        $orderOf = Project::withoutGlobalScopes()->whereIn('id', $expenses->pluck('project_id'))->pluck('service_order_id', 'id');
        $costs = $expenses->map(fn (Expense $e): array => $event($orderOf[$e->project_id] ?? null, (string) $e->spent_on, $zero, BigDecimal::of($e->amount)));

        return collect($payments->values()->all())->concat($refunds->values())->concat($costs->values());
    }
}
