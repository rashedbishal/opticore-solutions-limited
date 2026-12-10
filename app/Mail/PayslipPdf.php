<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class PayslipPdf extends Mailable
{
    public function __construct(public string $period, private readonly string $pdf) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your payslip for {$this->period}");
    }

    public function content(): Content
    {
        return new Content(htmlString: '<p>Your payslip is attached. Open it with the payslip password you set in the staff portal.</p>');
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return [Attachment::fromData(fn (): string => $this->pdf, "payslip-{$this->period}.pdf")->withMime('application/pdf')];
    }
}
