<?php

namespace App\Models\Scopes;

use App\Support\Tenancy\CurrentCompany;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * Restricts client-owned tables to the signed-in client's company. See
 * {@see CurrentCompany} for who is restricted.
 */
class CompanyScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $context = CurrentCompany::resolve();

        if (! $context['restricted']) {
            return;
        }

        if ($context['id'] === null) {
            $builder->whereRaw('1 = 0');

            return;
        }

        $builder->where($model->qualifyColumn('company_id'), $context['id']);
    }
}
