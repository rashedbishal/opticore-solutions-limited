<!DOCTYPE html>
<html lang="{{ $mushak ? 'bn' : 'en' }}">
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
@if($mushak)
@php
    $bnRegular = base64_encode((string) file_get_contents(resource_path('fonts/NotoSansBengali-Regular.ttf')));
    $bnBold = base64_encode((string) file_get_contents(resource_path('fonts/NotoSansBengali-Bold.ttf')));
@endphp
<style>
    @font-face { font-family: 'NotoBn'; font-weight: 400; src: url(data:font/ttf;base64,{{ $bnRegular }}) format('truetype'); }
    @font-face { font-family: 'NotoBn'; font-weight: 700; src: url(data:font/ttf;base64,{{ $bnBold }}) format('truetype'); }
    body { font-family: 'NotoBn', Helvetica, Arial, sans-serif; font-size: 12px; margin: 34px 30px; color: #000; }
    .head { text-align: center; position: relative; }
    .head .box { position: absolute; right: 0; top: 4px; border: 1.5px solid #000; padding: 6px 14px; font-weight: 700; font-size: 15px; }
    .head .gov { font-size: 13px; }
    .head h1 { font-size: 17px; margin: 14px 0 4px; }
    .head .rule { font-size: 12px; margin-bottom: 14px; }
    .seller { text-align: center; line-height: 1.7; margin-bottom: 14px; }
    table.two { border: 0; margin: 0 0 12px; }
    table.two td { border: 0; padding: 2px 0; line-height: 1.7; vertical-align: top; width: 50%; }
    table.two td.right { text-align: right; }
    table.grid { margin-top: 6px; }
    table.grid th, table.grid td { border: 1px solid #000; padding: 4px 3px; font-size: 10px; vertical-align: middle; text-align: center; }
    table.grid td { height: 30px; }
    table.grid td.num { text-align: right; }
    table.grid td.c { text-align: center; }
    table.grid td:nth-child(2) { text-align: left; }
    table.grid tr.sum td { font-weight: 700; }
    table.grid td.right { text-align: right; }
    .sign { margin-top: 18px; line-height: 2.1; }
    .note { margin-top: 26px; line-height: 1.7; text-align: justify; }
    .foot { margin-top: 36px; border-top: 1px solid #000; width: 190px; padding-top: 4px; font-size: 11px; }
</style>
@endif
</head>
<body>
@if($mushak)
    @php
        // The government tax challan, in BDT (a foreign-currency invoice at the rate it was issued with).
        $rate = $invoice->currency === 'BDT' ? 1.0 : (float) ($invoice->getAttribute('exchange_rate') ?: 1);
        $taka = fn ($value): string => number_format((float) $value * $rate, 2, '.', '');
        $total = (float) $invoice->amount;
        $vat = (float) $invoice->vat_amount;
        $net = $total - $vat;
        $vatRate = $net > 0 ? round($vat / $net * 100, 2) : 0;
        $sellerName = $seller->legal_name ?: 'Opticore Solutions Limited';
        $sellerBin = $seller->bin ?: (config('invoicing.seller_bin') ?: '—');
        $challanAddress = $seller->challan_address ?: $seller->address_bangladesh;
        $issued = $invoice->issued_at?->timezone('Asia/Dhaka');
    @endphp
    <div class="head">
        <div class="box">মূসক-৬.৩</div>
        <div class="gov">গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</div>
        <div class="gov"><strong>জাতীয় রাজস্ব বোর্ড</strong></div>
        <h1>কর চালানপত্র</h1>
        <div class="rule">[ বিধি ৪০ এর উপ-বিধি (১) এর দফা (গ) ও দফা (চ) দ্রষ্টব্য ]</div>
    </div>
    <div class="seller">
        <div>নিবন্ধিত ব্যক্তির নাম: <strong>{{ $sellerName }}</strong></div>
        <div>নিবন্ধিত ব্যক্তির বিআইএন: <strong>{{ $sellerBin }}</strong></div>
        <div>চালানপত্র ইস্যুর ঠিকানা: <strong>{!! nl2br(e($challanAddress)) !!}</strong></div>
    </div>
    <table class="two">
        <tr>
            <td>
                <div>ক্রেতার নাম: <strong>{{ $company->name }}</strong></div>
                <div>ক্রেতার বিআইএন: <strong>{{ $company->bin ?: '—' }}</strong></div>
                <div>সরবরাহের গন্তব্যস্থল: <strong>{{ $company->address ?: '—' }}</strong></div>
            </td>
            <td class="right">
                <div>চালানপত্র নম্বর: <strong>{{ $invoice->reference }}</strong></div>
                <div>ইস্যুর তারিখ: <strong>{{ $issued?->format('d/m/Y') }}</strong></div>
                <div>ইস্যুর সময়: <strong>{{ $issued?->format('H:i:s') }}</strong></div>
            </td>
        </tr>
    </table>
    <table class="grid">
        <thead>
            <tr>
                <th>ক্রমিক</th>
                <th>পণ্য বা সেবার বর্ণনা (প্রযোজ্য ক্ষেত্রে ব্র্যান্ড নামসহ)</th>
                <th>সরবরাহের একক</th>
                <th>পরিমাণ</th>
                <th>একক মূল্য (টাকায়)<sup>১</sup></th>
                <th>মোট মূল্য (টাকায়)<sup>১</sup></th>
                <th>সম্পূরক শুল্কের পরিমাণ (টাকায়)</th>
                <th>মূল্য সংযোজন করের হার/ সুনির্দিষ্ট কর</th>
                <th>মূল্য সংযোজন কর/ সুনির্দিষ্ট কর এর পরিমাণ (টাকায়)</th>
                <th>সকল প্রকার শুল্ক ও করসহ মূল্য</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="c">১</td>
                <td>{{ $invoice->label }}</td>
                <td class="c">সেবা</td>
                <td class="c">1</td>
                <td class="num">{{ $taka($net) }}</td>
                <td class="num">{{ $taka($net) }}</td>
                <td class="num">0.00</td>
                <td class="c">{{ $vatRate }}%</td>
                <td class="num">{{ $taka($vat) }}</td>
                <td class="num">{{ $taka($total) }}</td>
            </tr>
            <tr class="sum">
                <td colspan="5" class="right">সর্বমোট</td>
                <td class="num">{{ $taka($net) }}</td>
                <td class="num">0.00</td>
                <td></td>
                <td class="num">{{ $taka($vat) }}</td>
                <td class="num">{{ $taka($total) }}</td>
            </tr>
        </tbody>
    </table>
    <div class="sign">
        <div>প্রতিষ্ঠান কর্তৃপক্ষের দায়িত্বপ্রাপ্ত ব্যক্তির নাম: <strong>{{ $seller->responsible_name }}</strong></div>
        <div>পদবী : <strong>{{ $seller->responsible_designation }}</strong></div>
        <div>স্বাক্ষর:</div>
        <div>সীল:</div>
    </div>
    <p class="note">* উৎসে কর্তনযোগ্য সরবরাহের ক্ষেত্রে ফরমটি সমন্বিত কর চালানপত্র ও উৎসে কর কর্তন সনদপত্র হিসেবে বিবেচিত হইবে এবং উহা উৎসে কর কর্তনযোগ্য সরবরাহের ক্ষেত্রে প্রযোজ্য হইবে।</p>
    <p class="foot"><sup>১</sup> সকল প্রকার কর ব্যতীত মূল্য</p>
@else
    <h1>Invoice {{ $invoice->reference }}</h1>
    <p class="muted">Opticore Solutions Limited &middot; Order {{ $order->reference }}
        @if($invoice->issued_at) &middot; issued {{ $invoice->issued_at->timezone('Asia/Dhaka')->format('d M Y') }} @endif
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
@endif
</body>
</html>
