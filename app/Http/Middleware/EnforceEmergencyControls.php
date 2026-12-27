<?php

namespace App\Http\Middleware;

use App\Support\Clients\ClientFeatures;
use App\Support\EmergencyControls;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Applies the mother admin's emergency switches to clients. The staff portal,
 * the admin panel and the payment gateway callbacks are never blocked.
 */
class EnforceEmergencyControls
{
    public function handle(Request $request, Closure $next): Response
    {
        // (the web portal and the client API are one portal)
        if ($request->is('dashboard', 'dashboard/*', 'profile', 'profile/*', 'order-drafts', 'order-drafts/*', 'order-requests', 'order-requests/*', 'quotations', 'quotations/*', 'invoices', 'invoices/*', 'projects', 'projects/*', 'meetings', 'meetings/*',
            'api/v1/me', 'api/v1/projects', 'api/v1/projects/*', 'api/v1/quotations', 'api/v1/quotations/*', 'api/v1/invoices', 'api/v1/invoices/*', 'api/v1/order-drafts', 'api/v1/order-drafts/*', 'api/v1/order-requests', 'api/v1/order-requests/*', 'api/v1/meetings', 'api/v1/meetings/*', 'api/v1/deliverable-versions/*')
            && EmergencyControls::on(EmergencyControls::CLIENT_PORTAL_OFF)) {
            return $this->refuse($request, 503, 'The client portal is switched off for the moment. Please try again later.');
        }

        if ($request->isMethod('post') && $request->is('register') && EmergencyControls::on(EmergencyControls::REGISTRATION_PAUSED)) {
            abort(503, 'New registrations are paused for the moment. Please try again later.');
        }

        // New orders: starting a draft and sending it in. Drafts already saved stay as they are.
        if ($request->isMethod('post') && $request->is('order-drafts', 'order-drafts/*/submit', 'api/v1/order-drafts', 'api/v1/order-drafts/*/submit')
            && EmergencyControls::on(EmergencyControls::ORDERS_PAUSED)) {
            return $request->expectsJson() || $request->is('api/*')
                ? response()->json(['message' => 'New orders are paused for the moment. Your saved drafts are safe.'], 423)
                : abort(503, 'New orders are paused for the moment. Your saved drafts are safe; please try again later.');
        }

        // (a web client, or a client signing in with an API token)
        $company = ($request->user('web') ?? $request->user('sanctum'))?->company_id;

        if ($company !== null) {
            foreach (ClientFeatures::FEATURES as $feature => $definition) {
                if ($request->is(...$definition['paths']) && ClientFeatures::off($company, $feature)) {
                    return $this->refuse($request, 403, 'This feature is not switched on for your company. Please contact us.');
                }
            }
        }

        // History stays readable; only new messages are refused (SA-15).
        if ($request->isMethod('post') && $request->is('user-chat/*/message', 'admin/api/customer-conversations/*/message', 'projects/*/messages', 'api/v1/projects/*/messages')
            && EmergencyControls::on(EmergencyControls::CLIENT_CHAT_OFF)) {
            return response()->json(['message' => 'Messaging is paused for the moment. You can still read your earlier messages.'], 423);
        }

        return $next($request);
    }

    /** A page for the web, JSON for the API. */
    private function refuse(Request $request, int $status, string $message): Response
    {
        if ($request->is('api/*') || $request->expectsJson()) {
            return response()->json(['message' => $message], $status);
        }

        abort($status, $message);
    }
}
