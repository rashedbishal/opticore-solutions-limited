<?php

namespace App\Leads\Actions;

use App\Leads\Models\Lead;
use App\Models\Admin;
use App\Models\Company;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\ServiceFormVersion;
use App\Models\User;
use App\Support\Clients\ClientCompanies;
use App\Support\DocumentNumbers;
use App\Support\Orders\OrderRequests;
use App\Support\Quotations\Quotations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * A won lead becomes a client: a company and an account, an invitation to set a
 * password, and (when a service is chosen) a request with a draft quotation
 * for the counselor to finish (EXI-02).
 */
class ConvertLead
{
    public function __construct(private readonly Quotations $quotations, private readonly OrderRequests $requests, private readonly AddLeadNote $notes) {}

    /**
     * @return array{company: Company, quotation: Quotation|null}
     */
    public function handle(Lead $lead, Admin $by, ?string $serviceId): array
    {
        $email = Str::lower(trim((string) $lead->email));

        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw ValidationException::withMessages(['convert' => 'This lead has no email address to invite.']);
        }

        if (User::query()->where('email', $email)->exists()) {
            throw ValidationException::withMessages(['convert' => 'A client with this email already exists. Open them under Clients.']);
        }

        $version = $serviceId === null ? null : ServiceFormVersion::query()->where('service_id', $serviceId)->orderByDesc('version')->first();

        if ($serviceId !== null && $version === null) {
            throw ValidationException::withMessages(['convert' => 'That service has no published form yet.']);
        }

        [$user, $company, $quotation] = DB::transaction(function () use ($lead, $by, $email, $version): array {
            $user = User::create(['name' => $lead->name ?: $email, 'email' => $email, 'password' => Str::password(40), 'phone_number' => $lead->phone]);
            $user->forceFill(['email_verified_at' => now()])->save();

            $company = ClientCompanies::createFor($user, filled($lead->company) ? Company::TYPE_COMPANY : Company::TYPE_INDIVIDUAL, ['company_name' => $lead->company, 'industry' => $lead->industry], $lead->phone);
            $company->forceFill(['counselor_admin_id' => $by->getKey()])->save();

            $quotation = null;

            if ($version !== null) {
                /** @var OrderRequest $request */
                $request = DocumentNumbers::create(OrderRequest::class, 'REQ', [
                    'company_id' => $company->id,
                    'service_id' => $version->service_id,
                    'service_form_version_id' => $version->id,
                    'answers' => [],
                    'status' => OrderRequest::NEW,
                    'is_quick_response' => false,
                    'submitted_by_user_id' => $user->id,
                    'submitted_at' => now(),
                ]);
                $this->requests->assign($request, $by);

                $quotation = $this->quotations->create($request->refresh(), $by, [
                    'currency' => config('quotations.currencies')[0] ?? 'BDT',
                    'lines' => [['description' => 'Services as discussed with '.($lead->name ?: $email), 'quantity' => 1, 'unit_price' => (float) ($lead->deal_value ?? 0)]],
                    'payment_terms' => [['label' => 'Full payment on approval', 'percent' => 100]],
                ]);
            }

            return [$user, $company, $quotation];
        });

        // The invitation to set a password; a failure here does not undo the conversion.
        rescue(fn () => Password::sendResetLink(['email' => $user->email]));

        $this->notes->handle($lead, "Converted to a client: {$company->name}".($quotation ? " (draft quotation {$quotation->reference})" : ''), $by);

        return ['company' => $company, 'quotation' => $quotation];
    }
}
