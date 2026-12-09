<?php

namespace App\Support\Clients;

use App\Models\Company;
use App\Models\User;

/**
 * Creates the company a new client login belongs to (Tier 1 CLI-01: every
 * client is a company; individuals use the "individual" type with fewer
 * fields). Callers wrap this in the same transaction as the user insert.
 */
class ClientCompanies
{
    /**
     * @param  array{company_name?: string|null, industry?: string|null, established_year?: int|string|null, company_address?: string|null, company_description?: string|null}  $profile
     */
    public static function createFor(User $user, string $type, array $profile = [], ?string $phone = null): Company
    {
        $isCompany = $type === Company::TYPE_COMPANY;

        $company = Company::create([
            'name' => $isCompany && filled($profile['company_name'] ?? null) ? $profile['company_name'] : $user->name,
            'type' => $isCompany ? Company::TYPE_COMPANY : Company::TYPE_INDIVIDUAL,
            'industry' => $isCompany ? ($profile['industry'] ?? null) : null,
            'phone' => $phone,
            'address' => $profile['company_address'] ?? null,
            'established_year' => $isCompany ? ($profile['established_year'] ?? null) : null,
            'description' => $isCompany ? ($profile['company_description'] ?? null) : null,
        ]);

        // company_id is not mass assignable on purpose.
        $user->forceFill(['company_id' => $company->id])->save();

        return $company;
    }

    /**
     * A placeholder company for logins that arrive without a profile (social
     * sign-in, CLI-09: the profile is completed later).
     */
    public static function createIndividualFor(User $user): Company
    {
        return self::createFor($user, Company::TYPE_INDIVIDUAL, phone: $user->phone_number);
    }
}
