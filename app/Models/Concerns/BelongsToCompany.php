<?php

namespace App\Models\Concerns;

use App\Models\Company;
use App\Models\Scopes\CompanyScope;
use App\Support\Tenancy\CurrentCompany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Marks a table as owned by a client company (decision D3). Adds the company
 * filter to every query, fills `company_id` for signed-in clients on create,
 * and refuses to save a record that has no company.
 *
 * The table needs a non-null `company_id` column referencing `companies`.
 */
trait BelongsToCompany
{
    public static function bootBelongsToCompany(): void
    {
        static::addGlobalScope(new CompanyScope);

        static::creating(function ($model) {
            if ($model->company_id === null) {
                $model->company_id = CurrentCompany::id();
            }

            if ($model->company_id === null) {
                throw new \LogicException(static::class.' must belong to a company.');
            }
        });
    }

    /**
     * @return BelongsTo<Company, $this>
     */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }
}
