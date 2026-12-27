<?php

namespace App\Support;

use App\Mail\TaskStatusMail;
use App\Models\Category;
use App\Models\CheckoutMetadata;
use App\Models\Invoice;
use App\Models\PortfolioSubCategory;
use App\Models\ServiceOrder;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Invoicing\Invoices;
use App\Support\Projects\ProjectRoom;
use App\Support\Projects\Projects;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

/**
 * Automatically provisions a Client Workflow task when an order's payment
 * is confirmed successful.
 */
class TaskGenerator
{
    /**
     * Create the workflow task for a successfully paid order, unless one
     * already exists for this transaction or required data is missing.
     */
    public static function createFromTransaction(Transaction $transaction): ?Task
    {
        // (an older offer saved without a category still produces its work item, under "General")
        $category = $transaction->category ?: 'general';

        if (Task::where('transaction_id', $transaction->transaction_id)->exists()) {
            return null;
        }

        $user = User::where('email', $transaction->email)->first();

        if (! $user) {
            return null;
        }

        // Once the older Client Workflow is retired, the order and project are all a purchase makes (EXI-05).
        if (AgencySettings::int('workflow.retired') === 1) {
            self::createOrderAndProject($transaction, $user, null);

            return null;
        }

        $task = Task::create([
            'client_name' => $transaction->name,
            'user_id' => $user->id,
            'category' => $category,
            'sub_category_id' => $transaction->subcategory_id,
            'task_name' => self::taskName($category, $transaction->subcategory_id),
            'date' => now()->toDateString(),
            'state' => 'pending',
            'transaction_id' => $transaction->transaction_id,
        ]);

        self::createOrderAndProject($transaction, $user, $task);

        if ($user->notify_order_updates) {
            Mail::to($user->email)->queue(new TaskStatusMail($task, $user->name));
        }

        return $task;
    }

    /**
     * An instant purchase also becomes an order and a project, so it goes through
     * the same delivery pipeline as a quoted one (CLI-14, PRJ-07). The payment is
     * already safe by now, so a failure here must never undo or hide it.
     */
    private static function createOrderAndProject(Transaction $transaction, User $user, ?Task $task): void
    {
        try {
            if ($user->company_id === null || ServiceOrder::withoutGlobalScopes()->where('transaction_id', $transaction->transaction_id)->exists()) {
                return;
            }

            $name = $task?->task_name ?? self::taskName($transaction->category ?: 'general', $transaction->subcategory_id);

            /** @var ServiceOrder $order */
            $order = DocumentNumbers::create(ServiceOrder::class, 'SO', [
                'company_id' => $user->company_id,
                'quotation_id' => null,
                'quotation_version_id' => null,
                'transaction_id' => $transaction->transaction_id,
                'currency' => $transaction->currency ?: 'BDT',
                'total' => $transaction->amount,
                'payment_terms' => [['label' => 'Paid online at checkout', 'percent' => 100]],
                'status' => 'confirmed',
            ]);

            // Already paid, so the invoice is made, issued and settled at once. That puts it in
            // the books and the profit reports like any other order (BDT only: foreign
            // amounts would need a rate that this payment does not carry).
            if ($order->currency === 'BDT') {
                $invoices = app(Invoices::class);
                $invoice = Invoice::withoutGlobalScopes()->create([
                    'company_id' => $order->company_id,
                    'service_order_id' => $order->id,
                    'position' => 1,
                    'label' => $name,
                    'currency' => 'BDT',
                    'percent' => 100,
                    'amount' => $order->total,
                    'vat_amount' => 0,
                    'status' => Invoice::DRAFT,
                ]);
                $invoices->issue($invoice, now());
                $invoices->recordPayment($invoice->refresh(), ['method' => 'online', 'amount' => $order->total, 'note' => "Website checkout {$transaction->transaction_id}"]);
            }

            $project = app(Projects::class)->createFromOrder($order, $name, null);

            // The buyer can open their own project room straight away.
            app(ProjectRoom::class)->addClient($project, $user->id);

            // With no task to carry them, the buyer's notes become the first message in the project room.
            $notes = $task === null ? CheckoutMetadata::query()->where('transaction_id', $transaction->transaction_id)->value('notes') : null;

            if (filled($notes)) {
                app(ProjectRoom::class)->post($project, $user->name, (string) $notes, true, false, null, null);
            }
        } catch (Throwable $e) {
            Log::error('Instant order could not be turned into an order and project.', ['transaction' => $transaction->transaction_id, 'message' => $e->getMessage()]);
        }
    }

    /**
     * Generate a task name from the order's category and sub-category,
     * e.g. "Logo, Branding and Rebranding - Graphic Design".
     */
    public static function taskName(string $category, ?int $subCategoryId): string
    {
        $categoryLabel = Category::configShape()[$category]['label'] ?? Str::headline($category);

        $subCategoryName = $subCategoryId
            ? PortfolioSubCategory::find($subCategoryId)?->name
            : null;

        return $subCategoryName
            ? "{$subCategoryName} - {$categoryLabel}"
            : "{$categoryLabel} Service";
    }
}
