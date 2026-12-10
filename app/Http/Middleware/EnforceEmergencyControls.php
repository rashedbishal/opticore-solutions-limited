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
        if ($request->is('dashboard', 'dashboard/*', 'order-drafts', 'order-drafts/*', 'order-requests', 'order-requests/*', 'quotations', 'quotations/*', 'invoices', 'invoices/*', 'projects', 'projects/*', 'meetings', 'meetings/*')
            && EmergencyControls::on(EmergencyControls::CLIENT_PORTAL_OFF)) {
            abort(503, 'The client portal is switched off for the moment. Please try again later.');
        }

        $company = $request->user('web')?->company_id;

        if ($company !== null) {
            foreach (ClientFeatures::FEATURES as $feature => $definition) {
                if ($request->is(...$definition['paths']) && ClientFeatures::off($company, $feature)) {
                    abort(403, 'This feature is not switched on for your company. Please contact us.');
                }
            }
        }

        // History stays readable; only new messages are refused (SA-15).
        if ($request->isMethod('post') && $request->is('user-chat/*/message', 'admin/api/customer-conversations/*/message')
            && EmergencyControls::on(EmergencyControls::CLIENT_CHAT_OFF)) {
            return response()->json(['message' => 'Messaging is paused for the moment. You can still read your earlier messages.'], 423);
        }

        return $next($request);
    }
}
