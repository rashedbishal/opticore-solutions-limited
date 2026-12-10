<?php

namespace App\Support\Clients;

use App\Models\AuditLog;
use App\Models\Company;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Staff merge duplicate companies (CLI-15). Everything the duplicate owns moves
 * to the company that is kept; the duplicate and its login are suspended, since
 * there is one login per company.
 */
class CompanyMerge
{
    /**
     * @return array<string, int> table => rows moved
     */
    public function merge(Company $duplicate, Company $keep): array
    {
        if ($duplicate->is($keep)) {
            throw ValidationException::withMessages(['into' => 'Choose a different company.']);
        }

        // Read from the database itself, so a table added later is not forgotten.
        $tables = array_map(fn (object $row): string => $row->table_name, DB::select(
            "select table_name from information_schema.columns where table_schema = current_schema() and column_name = 'company_id' and table_name <> 'users'",
        ));

        return DB::transaction(function () use ($duplicate, $keep, $tables): array {
            $moved = [];

            foreach ($tables as $table) {
                $count = DB::table($table)->where('company_id', $duplicate->id)->update(['company_id' => $keep->id]);

                if ($count > 0) {
                    $moved[$table] = $count;
                }
            }

            $duplicate->suspend("Merged into {$keep->name}");

            $log = new AuditLog;
            $log->forceFill([
                'occurred_at' => now(),
                'actor_type' => 'admin',
                'actor_id' => auth('admin')->id(),
                'actor_name' => auth('admin')->user()?->name,
                'action' => 'merged',
                'auditable_type' => $duplicate->getMorphClass(),
                'auditable_id' => $duplicate->id,
                'new_values' => ['into' => $keep->id, 'moved' => $moved],
            ])->save();

            return $moved;
        });
    }
}
