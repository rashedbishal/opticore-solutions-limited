<?php

namespace App\Support\Finance;

use App\Models\Admin;
use App\Models\Project;
use App\Models\ServiceOrder;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Shares an order's value between its sub-projects, by percent or a fixed
 * amount per sub-project. The shares must add up to the order total. Each
 * change is a new version with a reason (the first one needs none).
 */
class RevenueAllocations
{
    public function mayEdit(Admin $admin): bool
    {
        return $admin->is_super_admin || $admin->full_access || $admin->canAccess('accounting');
    }

    public function total(Project $project): ?BigDecimal
    {
        $total = ServiceOrder::withoutGlobalScopes()->whereKey($project->service_order_id)->value('total');

        return $total === null ? null : BigDecimal::of((string) $total);
    }

    /**
     * @param  array<int, array{sub_project_id: string, mode: string, value: string|float|int}>  $lines
     */
    public function save(Project $project, array $lines, ?string $reason, Admin $by): int
    {
        if (! $this->mayEdit($by)) {
            throw ValidationException::withMessages(['allocation' => 'Only people with access to accounting can change how revenue is shared.']);
        }

        $total = $this->total($project) ?? throw ValidationException::withMessages(['allocation' => 'This project has no order total to share.']);
        $current = DB::table('revenue_allocations')->where('project_id', $project->id)->max('version');

        if ($current !== null && ($reason === null || trim($reason) === '')) {
            throw ValidationException::withMessages(['reason' => 'Say why the shares are changing.']);
        }

        $own = DB::table('sub_projects')->where('project_id', $project->id)->pluck('id')->all();
        $seen = [];
        $prepared = [];

        foreach ($lines as $line) {
            if (! in_array($line['sub_project_id'], $own, true) || isset($seen[$line['sub_project_id']]) || ! in_array($line['mode'], ['percent', 'amount'], true)) {
                throw ValidationException::withMessages(['allocation' => 'Each sub-project of this project can have one share.']);
            }

            $seen[$line['sub_project_id']] = true;
            $value = BigDecimal::of((string) $line['value']);
            $amount = $line['mode'] === 'percent' ? $total->multipliedBy($value)->dividedBy(100, 2, RoundingMode::HalfUp) : $value->toScale(2, RoundingMode::HalfUp);
            $prepared[] = ['sub_project_id' => $line['sub_project_id'], 'mode' => $line['mode'], 'value' => $value, 'amount' => $amount];
        }

        if ($prepared === []) {
            throw ValidationException::withMessages(['allocation' => 'Share the order between at least one sub-project.']);
        }

        $sum = array_reduce($prepared, fn (BigDecimal $carry, array $l): BigDecimal => $carry->plus($l['amount']), BigDecimal::zero());
        $gap = $total->minus($sum);

        // Rounding of percentages may leave a few cents; anything bigger does not reconcile.
        if ($gap->abs()->isGreaterThan('0.05')) {
            throw ValidationException::withMessages(['allocation' => "The shares add up to {$sum} but the order is {$total}. They must match."]);
        }

        if (! $gap->isZero()) {
            usort($prepared, fn (array $a, array $b): int => $b['amount']->compareTo($a['amount']));
            $prepared[0]['amount'] = $prepared[0]['amount']->plus($gap);
        }

        return DB::transaction(function () use ($project, $prepared, $reason, $by, $current): int {
            $version = (int) $current + 1;
            $id = DB::table('revenue_allocations')->insertGetId(['project_id' => $project->id, 'version' => $version, 'reason' => $reason, 'created_by_name' => $by->name, 'created_at' => now(), 'updated_at' => now()]);

            foreach ($prepared as $l) {
                DB::table('revenue_allocation_lines')->insert(['revenue_allocation_id' => $id, 'sub_project_id' => $l['sub_project_id'], 'mode' => $l['mode'], 'value' => (string) $l['value'], 'amount' => (string) $l['amount'], 'created_at' => now(), 'updated_at' => now()]);
            }

            return $version;
        });
    }

    /**
     * The latest version's lines, or null if none was ever saved.
     *
     * @return array{version: int, lines: array<int, \stdClass>}|null
     */
    public function current(string $projectId): ?array
    {
        $allocation = DB::table('revenue_allocations')->where('project_id', $projectId)->orderByDesc('version')->first();

        return $allocation === null ? null : ['version' => (int) $allocation->version, 'lines' => DB::table('revenue_allocation_lines')->where('revenue_allocation_id', $allocation->id)->get()->all()];
    }

    /**
     * @return array<int, string> oldest first
     */
    public function history(string $projectId): array
    {
        return DB::table('revenue_allocations')->where('project_id', $projectId)->orderBy('version')->get()
            ->map(fn ($a): string => "v{$a->version} by {$a->created_by_name}, ".substr((string) $a->created_at, 0, 10).($a->reason ? ": {$a->reason}" : ''))->all();
    }
}
