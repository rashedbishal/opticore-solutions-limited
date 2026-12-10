<?php

namespace App\Support\Messages;

use App\Models\MessageTemplate;

/**
 * The wording of emails clients receive: built in here, replaceable by an
 * admin. Words in braces are filled in when the email is written.
 */
class Wording
{
    /** @var array<string, array{name: string, subject: string, headline: string, body: string}> */
    public const DEFAULTS = [
        'request_received' => ['name' => 'Order request received', 'subject' => 'We received your request {reference}', 'headline' => 'We received your request', 'body' => 'Your request for {service} is with our team. A counselor will pick it up and prepare your quotation.'],
        'quotation_ready' => ['name' => 'Quotation ready', 'subject' => 'Your quotation {reference} is ready', 'headline' => 'Your quotation is ready', 'body' => "Total: {total}.\n{validity}"],
        'order_confirmed' => ['name' => 'Order confirmed', 'subject' => 'Order {order} is confirmed', 'headline' => 'Your order is confirmed', 'body' => 'Thank you for approving quotation {quotation}. Your order number is {order}.'],
        'invoice_issued' => ['name' => 'New invoice', 'subject' => 'Invoice {reference} is ready', 'headline' => 'You have a new invoice', 'body' => "{label}: {amount}.\n{due}"],
        'invoice_due_soon' => ['name' => 'Payment coming up', 'subject' => 'Invoice {reference} is due in {days}', 'headline' => 'A payment is coming up', 'body' => 'Invoice {reference} ({label}) is due in {days}, on {date}. Amount to pay: {owed}.'],
        'invoice_due_today' => ['name' => 'Payment due today', 'subject' => 'Invoice {reference} is due today', 'headline' => 'A payment is due today', 'body' => 'Invoice {reference} ({label}) is due today. Amount to pay: {owed}.'],
        'invoice_overdue' => ['name' => 'Payment overdue', 'subject' => 'Invoice {reference} is {days} overdue', 'headline' => 'A payment is overdue', 'body' => 'Invoice {reference} ({label}) was due on {date}, {days} ago. Amount to pay: {owed}. If you have already paid, please tell your counselor.'],
        'payment_received' => ['name' => 'Payment receipt', 'subject' => 'Receipt {receipt} for invoice {reference}', 'headline' => 'We received your payment', 'body' => "Thank you. We received {amount} for {label}.\n{balance}"],
        'staff_request_new' => ['name' => 'Staff: new order request', 'subject' => 'New order request {reference}{quick}', 'headline' => 'New order request', 'body' => '{company} sent a request for {service}.{urgent}'],
        'staff_request_assigned' => ['name' => 'Staff: request assigned to you', 'subject' => 'Request {reference} was assigned to you', 'headline' => 'A request is yours', 'body' => '{company} asked for {service}. Please prepare the quotation.{urgent}'],
        'staff_quotation_approved' => ['name' => 'Staff: client approved a quotation', 'subject' => 'Quotation {quotation} was approved', 'headline' => 'The client approved', 'body' => '{company} approved quotation {quotation}. Order {order} is confirmed ({total}).'],
        'staff_quotation_declined' => ['name' => 'Staff: client declined a quotation', 'subject' => 'Quotation {quotation} was declined', 'headline' => 'The client declined', 'body' => "{company} declined quotation {quotation}.\n{reason}"],
        'file_ready' => ['name' => 'File ready to review', 'subject' => 'A file is ready: {file}', 'headline' => 'A file is ready for you', 'body' => "{file} (version {version}) is ready in project {project}.\nPlease look at it and approve it, or tell us what to change."],
    ];

    /**
     * The words in braces one email can use.
     *
     * @return array<int, string>
     */
    public static function placeholders(string $key): array
    {
        $default = self::DEFAULTS[$key];
        preg_match_all('/\{[a-z]+\}/', "{$default['subject']} {$default['headline']} {$default['body']}", $found);

        return array_values(array_unique($found[0]));
    }

    /**
     * @param  array<string, string|int>  $values  keyed by placeholder name, without braces
     * @return array{0: string, 1: string, 2: array<int, string>} subject, headline, paragraphs
     */
    public static function render(string $key, array $values): array
    {
        $saved = rescue(fn (): ?MessageTemplate => MessageTemplate::query()->find($key));
        $text = $saved?->only(['subject', 'headline', 'body']) ?? self::DEFAULTS[$key];
        $map = [];

        foreach ($values as $name => $value) {
            $map["{{$name}}"] = (string) $value;
        }

        $lines = array_values(array_filter(array_map('trim', explode("\n", strtr($text['body'], $map))), fn (string $l): bool => $l !== ''));

        return [strtr($text['subject'], $map), strtr($text['headline'], $map), $lines];
    }
}
