<?php

namespace App\Support\StaffApp;

use App\Leads\Models\LeadSetting;
use Kreait\Firebase\Contract\Messaging;
use Kreait\Firebase\Factory;
use RuntimeException;

/**
 * The staff app's own Firebase project key, uploaded by the mother admin and
 * stored encrypted in Lead Settings. Deliberately separate from the calling
 * app's key (CallingAppFirebase): different app, different Firebase project.
 */
class StaffAppFirebase
{
    public function isConfigured(): bool
    {
        return LeadSetting::current()->staff_app_firebase_service_account !== null;
    }

    /**
     * @return array{project_id: string, client_email: string}|null
     */
    public function summary(): ?array
    {
        $account = LeadSetting::current()->staff_app_firebase_service_account;

        return is_array($account)
            ? ['project_id' => (string) ($account['project_id'] ?? ''), 'client_email' => (string) ($account['client_email'] ?? '')]
            : null;
    }

    public static function validationError(mixed $account): ?string
    {
        if (! is_array($account)
            || ($account['type'] ?? null) !== 'service_account'
            || ! is_string($account['project_id'] ?? null)
            || ! is_string($account['client_email'] ?? null)
            || ! is_string($account['private_key'] ?? null)
            || ! str_contains($account['private_key'], 'PRIVATE KEY')) {
            return 'This is not a Firebase service account key file. In Firebase: Project settings → Service accounts → Generate new private key.';
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $account
     */
    public function store(array $account): void
    {
        LeadSetting::current()->update(['staff_app_firebase_service_account' => $account]);
    }

    public function remove(): void
    {
        LeadSetting::current()->update(['staff_app_firebase_service_account' => null]);
    }

    public function messaging(): Messaging
    {
        $account = LeadSetting::current()->staff_app_firebase_service_account;

        if (! is_array($account)) {
            throw new RuntimeException('The staff app Firebase key is not set.');
        }

        return (new Factory)->withServiceAccount($account)->createMessaging();
    }
}
