<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderDraftReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $recipientName,
        public string $serviceName,
        public int $daysLeft,
        public string $url,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your {$this->serviceName} order draft expires in {$this->daysLeft} ".($this->daysLeft === 1 ? 'day' : 'days'));
    }

    public function content(): Content
    {
        return new Content(view: 'emails.order_draft_reminder');
    }
}
