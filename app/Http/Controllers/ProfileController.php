<?php

namespace App\Http\Controllers;

use App\Events\UserPresenceUpdated;
use App\Mail\SecurityAlertMail;
use App\Models\Task;
use App\Models\Transaction;
use App\Support\AgencySettings;
use App\Support\Clients\DataDeletion;
use App\Support\InvoicePdfBuilder;
use App\Support\PendingOrderResolver;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Profile', [
            'tasks' => Task::with(['subCategory', 'transaction'])
                ->where('user_id', $user->id)
                ->latest()
                ->paginate(4, ['*'], 'tasks_page')
                ->through(fn (Task $task) => [
                    'id' => $task->id,
                    'task_name' => $task->task_name,
                    'category' => $task->category,
                    'sub_category' => $task->subCategory?->name,
                    'order_number' => $task->transaction?->order_number,
                    // an exact moment, so the browser shows the client's own local date (a bare date reads a day early west of UTC)
                    'date' => ($task->created_at ?? $task->date)?->toIso8601String(),
                    'state' => $task->state,
                    'image_url' => $task->image_path ? asset('storage/'.$task->image_path) : null,
                ]),
            'orders' => Transaction::with('subCategory')
                ->where('email', $user->email)
                ->where('status', 'Processing')
                ->latest()
                ->paginate(3, ['*'], 'orders_page')
                ->through(fn (Transaction $transaction) => [
                    'id' => $transaction->id,
                    'order_number' => $transaction->order_number,
                    'invoice_number' => $transaction->invoice_number,
                    'category' => $transaction->category,
                    'sub_category' => $transaction->subCategory?->name,
                    'amount' => $transaction->amount,
                    'currency' => $transaction->currency,
                    'transaction_id' => $transaction->transaction_id,
                    'date' => $transaction->created_at?->toIso8601String(),
                ]),
            'pendingOrders' => PendingOrderResolver::forUser($user),
            'notifyOrderUpdates' => (bool) $user->notify_order_updates,
            'emailDigest' => (bool) $user->email_digest,
            'deletionStatus' => DB::table('data_deletion_requests')->where('user_id', $user->id)->latest('id')->value('status'),
            'notifySecurityAlerts' => (bool) $user->notify_security_alerts,
            'notifyPromotionalEmails' => (bool) $user->notify_promotional_emails,
            'isSocialAccount' => (bool) ($user->google_id || $user->facebook_id),
            'company' => $user->company === null ? null : [
                'name' => $user->company->name,
                'phone' => $user->company->phone,
                'address' => $user->company->address,
                'bin' => $user->company->bin,
                'has_licence' => $user->company->trade_licence_path !== null,
            ],
        ]);
    }

    /**
     * The client's own company: contact number, address, and the optional trade licence.
     */
    public function updateCompany(Request $request): RedirectResponse
    {
        $company = $request->user()->company;
        abort_if($company === null, 404);

        $validated = $request->validate([
            'phone' => ['nullable', 'string', 'max:32'],
            'address' => ['nullable', 'string', 'max:1000'],
            'bin' => ['nullable', 'string', 'regex:/^[0-9]{9,13}$/'],
            'trade_licence' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $company->fill(['phone' => $validated['phone'] ?? null, 'address' => $validated['address'] ?? null, 'bin' => $validated['bin'] ?? null]);

        if ($request->hasFile('trade_licence')) {
            $old = $company->trade_licence_path;
            $company->trade_licence_path = $request->file('trade_licence')->store('trade-licences', 'local');
            $old !== null && Storage::disk('local')->delete($old);
        }

        $company->save();

        return back()->with('success', 'Company details saved.');
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'address' => ['nullable', 'string', 'max:500'],
            'country' => ['nullable', 'string', 'max:100'],
        ]);

        $request->user()->update($validated);

        return redirect()->route('profile')->with('success', 'Profile updated successfully.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $user = $request->user();

        $user->update(['password' => Hash::make($request->password)]);

        if ($user->notify_security_alerts) {
            Mail::to($user->email)->queue(new SecurityAlertMail(
                recipientName: $user->name,
                type: 'password_change',
                ip: $request->ip(),
                userAgent: $request->userAgent() ?? 'Unknown',
                time: now()->format('d M Y, H:i T'),
            ));
        }

        return back()->with('password_updated', true);
    }

    public function updatePreferences(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'notify_order_updates' => ['sometimes', 'boolean'],
            'email_digest' => ['sometimes', 'boolean'],
            'notify_security_alerts' => ['sometimes', 'boolean'],
            'notify_promotional_emails' => ['sometimes', 'boolean'],
        ]);

        $request->user()->update($validated);

        return back();
    }

    /**
     * Ask staff to remove personal data (AUD-12). Works whether or not self-delete is on.
     */
    public function requestDataDeletion(Request $request, DataDeletion $deletion): RedirectResponse
    {
        $deletion->request($request->user(), $request->validate(['reason' => ['nullable', 'string', 'max:1000']])['reason'] ?? null);

        return back()->with('success', 'We have your request and will answer soon.');
    }

    public function deleteAccount(Request $request): RedirectResponse
    {
        abort_unless(AgencySettings::int('clients.self_delete') === 1, 403, 'To close your account, please contact us.');

        $user = $request->user();
        $isSocialAccount = (bool) ($user->google_id || $user->facebook_id);

        if (! $isSocialAccount) {
            $request->validate([
                'password' => ['required', 'current_password'],
            ]);
        }

        Cache::forget("user_chat_online_{$user->id}");
        broadcast(new UserPresenceUpdated(userId: $user->id, online: false));

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        // Free the email for a future registration. Orders, invoices, and
        // workflow tasks stay intact and admin-visible — they key off this
        // row's id (Task) or their own independent email snapshot
        // (Transaction), never the live email below.
        $user->forceFill([
            'original_email' => $user->original_email ?? $user->email,
            'email' => "deleted-user-{$user->id}@deleted.invalid",
            // Frees the username for a future registration too.
            'username' => null,
        ])->save();

        $user->delete();

        return redirect('/');
    }

    public function downloadInvoice(Request $request, Transaction $transaction): HttpResponse
    {
        abort_unless($transaction->email === $request->user()->email, 403);
        abort_unless($transaction->status === 'Processing' && $transaction->invoice_number, 404);

        return response(InvoicePdfBuilder::cachedContent($transaction), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="Invoice-'.$transaction->invoice_number.'.pdf"',
        ]);
    }

    public function verifyInvoice(Request $request, string $token): HttpResponse
    {
        try {
            $transactionId = Crypt::decryptString(strtr($token, '-_', '+/'));
        } catch (DecryptException) {
            abort(404);
        }

        $transaction = Transaction::findOrFail($transactionId);

        abort_unless($transaction->email === $request->user()->email, 403);
        abort_unless($transaction->status === 'Processing' && $transaction->invoice_number, 404);

        return response(InvoicePdfBuilder::cachedContent($transaction), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="Invoice-'.$transaction->invoice_number.'.pdf"',
        ]);
    }
}
