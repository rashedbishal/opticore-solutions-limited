<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
    body { font-family: Helvetica, Arial, sans-serif; color: #1e293b; font-size: 13px; margin: 40px; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    .muted { color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; }
    th, td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    td.num, th.num { text-align: right; }
    .grand td { font-weight: bold; border-top: 2px solid #1e293b; }
    .status { display: inline-block; padding: 2px 10px; border-radius: 10px; background: #e2e8f0; font-size: 11px; text-transform: uppercase; }
</style>
</head>
<body>
    <h1>Invoice {{ $invoice->reference }}</h1>
    <p class="muted">Opticore Solutions Limited &middot; Order {{ $order->reference }}
        @if($invoice->issued_at) &middot; issued {{ $invoice->issued_at->format('d M Y') }} @endif
        @if($invoice->due_on) &middot; due {{ $invoice->due_on->format('d M Y') }} @endif</p>
    <p><strong>Billed to:</strong> {{ $company->name }}</p>
    <p><span class="status">{{ str_replace('_', ' ', $invoice->status) }}</span></p>

    <table>
        <thead><tr><th>Description</th><th class="num">Share</th><th class="num">Amount ({{ $invoice->currency }})</th></tr></thead>
        <tbody>
            <tr><td>{{ $invoice->label }}</td><td class="num">{{ rtrim(rtrim($invoice->percent, '0'), '.') }}%</td><td class="num">{{ $invoice->amount }}</td></tr>
        </tbody>
    </table>

    <table style="width: 45%; margin-left: 55%;">
        <tr><td>VAT included</td><td class="num">{{ $invoice->vat_amount }}</td></tr>
        <tr><td>Received</td><td class="num">{{ $invoice->paid_amount }}</td></tr>
        @if((float) $invoice->tax_withheld_amount > 0)
            <tr><td>Tax withheld by client</td><td class="num">{{ $invoice->tax_withheld_amount }}</td></tr>
        @endif
        @if((float) $invoice->credited_amount > 0)
            <tr><td>Credit given</td><td class="num">{{ $invoice->credited_amount }}</td></tr>
        @endif
        <tr class="grand"><td>Balance due</td><td class="num">{{ $invoice->outstanding() }}</td></tr>
    </table>
</body>
</html>
