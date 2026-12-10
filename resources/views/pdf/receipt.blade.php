<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
    body { font-family: Helvetica, Arial, sans-serif; color: #1e293b; font-size: 13px; margin: 40px; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    .muted { color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; }
    td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; }
    td.num { text-align: right; }
</style>
</head>
<body>
    <h1>Receipt {{ $payment->receipt_reference }}</h1>
    <p class="muted">Opticore Solutions Limited &middot; received {{ $payment->received_on->format('d M Y') }}</p>
    <p><strong>From:</strong> {{ $company->name }}</p>
    <table>
        <tr><td>For invoice</td><td class="num">{{ $invoice->reference }} &middot; {{ $invoice->label }}</td></tr>
        <tr><td>Method</td><td class="num">{{ str_replace('_', ' ', $payment->method) }}</td></tr>
        <tr><td>Amount received ({{ $invoice->currency }})</td><td class="num"><strong>{{ $payment->amount }}</strong></td></tr>
        @if((float) $payment->tax_withheld > 0)
            <tr><td>Tax withheld by you (certificate on file)</td><td class="num">{{ $payment->tax_withheld }}</td></tr>
        @endif
        <tr><td>Balance on this invoice after this payment</td><td class="num">{{ $invoice->outstanding() }}</td></tr>
    </table>
    @if($payment->note)<p class="muted">{{ $payment->note }}</p>@endif
</body>
</html>
