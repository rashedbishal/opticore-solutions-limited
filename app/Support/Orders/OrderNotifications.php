<?php

namespace App\Support\Orders;

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Company;
use App\Models\DeliverableVersion;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\ServiceOrder;
use App\Models\StaffNotice;
use App\Models\User;
use App\Notifications\StaffAlertPush;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Messages\Wording;
use App\Support\StaffApp\StaffAppPush;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Emails for each step of the order flow, so nobody has to keep checking lists.
 * Sending never breaks the step itself: a mail that cannot be queued is logged
 * and the workflow carries on. Call these after the database change is saved.
 */
class OrderNotifications
{
    public function __construct(
        private readonly OrderRequests $requests,
        private readonly ApprovalEngine $approvals,
    ) {}

    /** A client sent a request: tell the counselors, and confirm to the client. */
    public function requestSubmitted(OrderRequest $request): void
    {
        $request->loadMissing(['service', 'company.owner']);
        $quick = $request->is_quick_response ? ' (quick response)' : '';

        foreach ($this->requests->counselors() as $counselor) {
            [$subject, $headline, $lines] = Wording::render('staff_request_new', ['reference' => $request->reference, 'quick' => $quick, 'company' => $request->company->name, 'service' => $request->service->name, 'urgent' => $request->is_quick_response ? ' They asked for a quick response.' : '']);
            $this->send($counselor->email, $counselor->name, $subject, $headline, $lines, 'Open the request', route('admin.order-requests.show', $request));
        }

        $this->worded($request->company, 'request_received', ['reference' => $request->reference, 'service' => $request->service->name], 'See my requests', route('order-requests.show', $request));
    }

    /** A counselor was given a request. */
    public function requestAssigned(OrderRequest $request): void
    {
        $counselor = $request->counselor_admin_id === null ? null : Admin::find($request->counselor_admin_id);

        if ($counselor === null) {
            return;
        }

        $request->loadMissing(['service', 'company']);

        [$subject, $headline, $lines] = Wording::render('staff_request_assigned', ['reference' => $request->reference, 'company' => $request->company->name, 'service' => $request->service->name, 'urgent' => $request->is_quick_response ? ' It is marked as a quick response.' : '']);
        $this->send($counselor->email, $counselor->name, $subject, $headline, $lines, 'Open the request', route('admin.order-requests.show', $request));
    }

    /** The quotation reached the client. */
    public function quotationSent(Quotation $quotation): void
    {
        $quotation->loadMissing('company.owner', 'orderRequest');
        $version = $quotation->currentVersion();

        $this->worded($quotation->company, 'quotation_ready', [
            'reference' => $quotation->reference,
            'total' => "{$version->total} {$version->currency}",
            'validity' => $version->valid_until ? "It is valid until {$version->valid_until->format('d M Y')}." : 'Please review it and let us know.',
        ], 'View my quotation', route('quotations.show', $quotation));
    }

    /** A quotation is over the limits: ask the people who may approve it. */
    public function approvalNeeded(Quotation $quotation): void
    {
        $version = $quotation->currentVersion();
        $approval = ApprovalRequest::find($version->approval_request_id);
        $step = $approval?->steps()->where('status', ApprovalStep::PENDING)->first();

        if ($approval === null || $step === null) {
            return;
        }

        foreach ($this->approvals->eligibleApprovers($approval, $step) as $approver) {
            [$subject, $headline, $lines] = Wording::render('staff_approval_needed', ['quotation' => $quotation->reference, 'author' => (string) $quotation->created_by_name, 'total' => "{$version->total} {$version->currency}", 'discount' => (string) $version->discount_percent]);
            $this->send($approver->email, $approver->name, $subject, $headline, $lines, 'Review it', route('admin.order-requests.quotations.show', [$quotation->order_request_id, $quotation]));
        }
    }

    /** A Super Admin decided the approval: tell the counselor who wrote it. */
    public function approvalDecided(Quotation $quotation, bool $approved, ?string $comment): void
    {
        $author = $quotation->created_by_admin_id === null ? null : Admin::find($quotation->created_by_admin_id);

        if ($author === null) {
            return;
        }

        [$subject, $headline, $lines] = Wording::render($approved ? 'staff_approval_yes' : 'staff_approval_no', ['quotation' => $quotation->reference, 'comment' => $comment ? "Comment: {$comment}" : '']);
        $this->send($author->email, $author->name, $subject, $headline, $lines, 'Open the quotation', route('admin.order-requests.quotations.show', [$quotation->order_request_id, $quotation]));
    }

    /** The client approved: tell the counselor, and confirm the order to the client. */
    public function quotationApproved(Quotation $quotation, ServiceOrder $order): void
    {
        $quotation->loadMissing('company.owner');

        [$subject, $headline, $lines] = Wording::render('staff_quotation_approved', ['quotation' => $quotation->reference, 'company' => $quotation->company->name, 'order' => $order->reference, 'total' => "{$order->total} {$order->currency}"]);
        $this->toAuthor($quotation, $subject, $headline, $lines);

        $this->worded($quotation->company, 'order_confirmed', ['order' => $order->reference, 'quotation' => $quotation->reference], 'View my quotation', route('quotations.show', $quotation));
    }

    public function quotationRejected(Quotation $quotation): void
    {
        $quotation->loadMissing('company');

        [$subject, $headline, $lines] = Wording::render('staff_quotation_declined', ['quotation' => $quotation->reference, 'company' => $quotation->company->name, 'reason' => $quotation->rejection_reason ? "Reason: {$quotation->rejection_reason}" : '']);
        $this->toAuthor($quotation, $subject, $headline, $lines);
    }

    public function renewalRequested(Quotation $quotation): void
    {
        $quotation->loadMissing('company');

        [$subject, $headline, $lines] = Wording::render('staff_renewal', ['quotation' => $quotation->reference, 'company' => $quotation->company->name]);
        $this->toAuthor($quotation, $subject, $headline, $lines);
    }

    /** The invoice was issued: tell the client what is due and by when. */
    public function invoiceIssued(Invoice $invoice): void
    {
        $invoice->loadMissing('company.owner');

        $this->worded($invoice->company, 'invoice_issued', [
            'reference' => $invoice->reference,
            'label' => $invoice->label,
            'amount' => "{$invoice->amount} {$invoice->currency}",
            'due' => $invoice->due_on ? "Please pay by {$invoice->due_on->format('d M Y')}." : 'Please pay it as soon as you can.',
        ], 'View my invoice', route('invoices.show', $invoice));
    }

    /**
     * A payment reminder. `$offset` is days past the due date (negative: still to go).
     * A week after the due date, accounts are told too.
     */
    public function invoiceReminder(Invoice $invoice, string $kind, int $offset): void
    {
        $invoice->loadMissing('company.owner');
        $owed = "{$invoice->outstanding()} {$invoice->currency}";
        $days = abs($offset);
        $this->worded($invoice->company, match (true) {
            $offset < 0 => 'invoice_due_soon',
            $offset === 0 => 'invoice_due_today',
            default => 'invoice_overdue',
        }, [
            'reference' => $invoice->reference,
            'label' => $invoice->label,
            'days' => $days.($days === 1 ? ' day' : ' days'),
            'date' => $invoice->due_on->format('d M Y'),
            'owed' => $owed,
        ], 'View my invoice', route('invoices.show', $invoice));

        if ($kind === 'after_7') {
            foreach (Admin::query()->get()->filter(fn (Admin $admin): bool => $admin->canAccess('invoices')) as $accountant) {
                [$subject, $headline, $lines] = Wording::render('staff_overdue_week', ['reference' => $invoice->reference, 'company' => $invoice->company->name, 'owed' => $owed, 'date' => $invoice->due_on->format('d M Y')]);
                $this->send($accountant->email, $accountant->name, $subject, $headline, $lines, 'Open the invoice', route('admin.invoices.show', $invoice));
            }
        }
    }

    /** Accounts recorded a payment: send the client the receipt. */
    public function paymentReceived(InvoicePayment $payment): void
    {
        $invoice = $payment->invoice()->first();

        if ($invoice === null) {
            return;
        }

        $invoice->loadMissing('company.owner');
        $settled = $invoice->status === Invoice::PAID;

        $this->worded($invoice->company, 'payment_received', [
            'receipt' => $payment->receipt_reference,
            'reference' => $invoice->reference,
            'amount' => "{$payment->amount} {$invoice->currency}",
            'label' => $invoice->label,
            'balance' => $settled ? 'This invoice is now fully paid.' : "Still to pay on this invoice: {$invoice->outstanding()} {$invoice->currency}.",
        ], 'View my invoice', route('invoices.show', $invoice));
    }

    /** Straight to the inbox, never kept in the alerts list: sign-in codes and security notices. */
    public function sendNow(string $email, string $name, string $subject, string $headline, array $lines, string $label, string $url): void
    {
        Mail::to($email)->queue(new OrderFlowMail($subject, $name, $headline, array_values($lines), $label, $url));
    }

    /** An email to anyone by address, for example a client invited to a meeting. */
    public function toPerson(string $email, string $name, string $subject, string $headline, array $lines, string $label, string $url): void
    {
        $this->send($email, $name, $subject, $headline, $lines, $label, $url);
    }

    /** A staff alert (project timing, approvals waiting). */
    public function toStaff(Admin $admin, string $subject, string $headline, array $lines, string $label, string $url): void
    {
        $this->send($admin->email, $admin->name, $subject, $headline, $lines, $label, $url);
    }

    /** The Team Leader released a file: tell the client it is ready to look at. */
    public function deliverableReleased(DeliverableVersion $version): void
    {
        $project = $version->deliverable->project()->first();

        if ($project === null) {
            return;
        }

        $project->loadMissing('company.owner');

        $this->worded($project->company, 'file_ready', [
            'file' => $version->deliverable->name,
            'version' => $version->version,
            'project' => $project->reference,
        ], 'Open my project', route('projects.show', $project->id));
    }

    /** The client answered: tell whoever uploaded the version. */
    public function deliverableDecided(DeliverableVersion $version): void
    {
        $uploader = $version->uploaded_by_admin_id === null ? null : Admin::find($version->uploaded_by_admin_id);

        if ($uploader === null) {
            return;
        }

        $approved = $version->client_decision === 'approved';
        $name = $version->deliverable->name;

        [$subject, $headline, $lines] = Wording::render($approved ? 'staff_file_approved' : 'staff_file_changes', ['file' => $name, 'version' => $version->version, 'note' => (string) ($version->client_note ?? '')]);
        $this->send($uploader->email, $uploader->name, $subject, $headline, $lines, 'Open the project', route('admin.projects.show', $version->deliverable->project_id));
    }

    /**
     * @param  array<int, string>  $lines
     */
    private function toAuthor(Quotation $quotation, string $subject, string $headline, array $lines): void
    {
        $author = $quotation->created_by_admin_id === null ? null : Admin::find($quotation->created_by_admin_id);

        if ($author === null) {
            return;
        }

        $this->send(
            $author->email,
            $author->name,
            $subject,
            $headline,
            $lines,
            'Open the quotation',
            route('admin.order-requests.quotations.show', [$quotation->order_request_id, $quotation]),
        );
    }

    /**
     * A client email whose wording an admin can change.
     *
     * @param  array<string, string|int>  $values
     */
    private function worded(Company $company, string $key, array $values, string $label, string $url): void
    {
        [$subject, $headline, $lines] = Wording::render($key, $values);

        $this->toClient($company, $subject, $headline, $lines, $label, $url);

        // Money emails also go to the billing contact, when there is one (CLI-03).
        $billing = $company->getAttribute('billing_email');

        if ($billing !== null && $billing !== $company->owner?->email && (str_starts_with($key, 'invoice_') || $key === 'payment_received')) {
            $this->send($billing, (string) ($company->getAttribute('billing_name') ?: $billing), $subject, $headline, $lines, $label, $url);
        }
    }

    /**
     * @param  array<int, string>  $lines
     */
    private function toClient(Company $company, string $subject, string $headline, array $lines, string $label, string $url): void
    {
        $owner = $company->owner;

        if ($owner === null) {
            return;
        }

        $this->send($owner->email, $owner->name, $subject, $headline, $lines, $label, $url);
    }

    /**
     * @param  array<int, string>  $lines
     */
    private function send(string $to, string $name, string $subject, string $headline, array $lines, string $label, string $url): void
    {
        try {
            // Staff also see it in the portal; those on a daily summary get no instant email.
            if (rescue(fn (): bool => $this->recordForStaff($to, $subject, $lines, $url), false)) {
                return;
            }

            // A client on the daily summary gets a line in it instead (NOT-05).
            $client = User::query()->where('email', $to)->first();

            if ($client !== null && $client->getAttribute('email_digest')) {
                DB::table('client_notices')->insert(['user_id' => $client->id, 'title' => mb_substr($subject, 0, 255), 'url' => mb_substr($url, 0, 500), 'created_at' => now(), 'updated_at' => now()]);

                return;
            }

            Mail::to($to)->queue(new OrderFlowMail($subject, $name, $headline, array_values($lines), $label, $url));
        } catch (Throwable $e) {
            Log::error('Order flow email could not be queued.', ['subject' => $subject, 'message' => $e->getMessage()]);
        }
    }

    /**
     * Alerts a person cannot choose to delay: security, an approval waiting for
     * them, and payroll.
     */
    public static function alwaysInstant(string $subject): bool
    {
        return preg_match('/(sign-?in|log-?in|password|two-?factor|2fa|security|new device|session)|(waiting for (you|your)|needs your approval|approval is waiting|approval needed|still waiting)|(payroll|payslip|salar(y|ies))/i', $subject) === 1;
    }

    /**
     * @param  array<int, string>  $lines
     * @return bool true when the email should wait for the daily summary
     */
    private function recordForStaff(string $email, string $subject, array $lines, string $url): bool
    {
        $admin = Admin::query()->where('email', $email)->first();

        if ($admin === null) {
            return false;
        }

        // Security, approvals waiting for the person, and payroll are never held for the daily summary.
        $held = (bool) $admin->email_digest && ! self::alwaysInstant($subject);

        // On their device too, if they have allowed it. A push problem must not stop the email.
        rescue(function () use ($admin, $subject, $url): void {
            if ($admin->pushSubscriptions()->exists()) {
                $admin->notify(new StaffAlertPush(mb_substr($subject, 0, 150), $url));
            }
        });

        // And on their phone, if they use the staff app. Only the subject, like the browser alert above.
        rescue(fn () => StaffAppPush::toAdmins([(int) $admin->getKey()], 'Opticore', mb_substr($subject, 0, 150), $url));

        StaffNotice::create([
            'admin_id' => $admin->getKey(),
            'title' => mb_substr($subject, 0, 255),
            'body' => implode(' ', $lines),
            'url' => mb_substr($url, 0, 500),
            'held_for_digest' => $held,
        ]);

        return $held;
    }
}
