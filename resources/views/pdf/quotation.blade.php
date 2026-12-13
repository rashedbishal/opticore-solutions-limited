<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
    body { font-family: Helvetica, Arial, sans-serif; color: #1e293b; font-size: 13px; margin: 40px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .muted { color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; }
    th, td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th.num, td.num { text-align: right; }
    .totals { width: 45%; margin-left: 55%; }
    .totals td { border: 0; padding: 4px 6px; }
    .grand td { font-weight: bold; border-top: 2px solid #1e293b; }
    .box { margin-top: 18px; white-space: pre-line; }
</style>
</head>
<body>
    <h1>Quotation {{ $quotation->reference }}</h1>
    <p class="muted">Opticore Solutions Limited &middot; Version {{ $version->version }}
        @if($version->valid_until) &middot; valid until {{ $version->valid_until->format('d M Y') }} @endif</p>
    <p><strong>{{ $company->name }}</strong>@if($service) &middot; {{ $service }} @endif</p>

    <table>
        <thead><tr><th>Description</th><th class="num">Quantity</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
        <tbody>
        @foreach($version->lines as $line)
            <tr><td>{{ $line['description'] }}</td><td class="num">{{ $line['quantity'] }}</td><td class="num">{{ $line['unit_price'] }}</td><td class="num">{{ $line['amount'] }}</td></tr>
        @endforeach
        </tbody>
    </table>

    <table class="totals">
        <tr><td>Subtotal</td><td class="num">{{ $version->subtotal }}</td></tr>
        @if((float) $version->discount_amount > 0)
            <tr><td>Discount ({{ rtrim(rtrim($version->discount_percent, '0'), '.') }}%)</td><td class="num">-{{ $version->discount_amount }}</td></tr>
        @endif
        <tr><td>VAT ({{ rtrim(rtrim($version->vat_rate, '0'), '.') }}%{{ $version->prices_include_vat ? ', included' : '' }})</td><td class="num">{{ $version->vat_amount }}</td></tr>
        <tr class="grand"><td>Total ({{ $version->currency }})</td><td class="num">{{ $version->total }}</td></tr>
    </table>

    <h3>Payment schedule</h3>
    <table>
        @foreach($version->payment_terms as $term)
            <tr><td>{{ $term['label'] }}</td><td class="num">{{ $term['percent'] }}%</td><td class="num">{{ number_format((float) $version->total * (float) $term['percent'] / 100, 2) }} {{ $version->currency }}</td></tr>
        @endforeach
    </table>

    @if($version->estimated_delivery_days)
        <p class="box"><strong>Estimated delivery:</strong> {{ $version->estimated_delivery_days }} working days after the first payment and all material are received.</p>
    @endif
    @foreach(['scope' => 'Scope', 'deliverables_text' => 'Deliverables', 'assumptions' => 'Assumptions', 'exclusions' => 'Exclusions'] as $key => $label)
        @if($version->getAttribute($key))<p class="box"><strong>{{ $label }}</strong>{{ "\n" }}{{ $version->getAttribute($key) }}</p>@endif
    @endforeach
    @if($version->revisions_included !== null)<p class="box"><strong>Revisions included:</strong> {{ $version->revisions_included }}</p>@endif
    @if($version->notes)<p class="box"><strong>Notes</strong>{{ "\n" }}{{ $version->notes }}</p>@endif
    @if($version->fullTerms())<p class="box"><strong>Terms</strong>{{ "\n" }}{{ $version->fullTerms() }}</p>@endif
</body>
</html>
