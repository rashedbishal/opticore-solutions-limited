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
</style>
</head>
<body>
    <h1>Payslip {{ $payslip->run->period }}</h1>
    <p class="muted">Opticore Solutions Limited</p>
    <p><strong>{{ $employee->full_name }}</strong> &middot; {{ $employee->employee_code }} &middot; {{ $employee->department->name }}, {{ $employee->designation->name }}</p>

    <table>
        <thead><tr><th>Item</th><th class="num">BDT</th></tr></thead>
        <tbody>
            @foreach($payslip->lines as $line)
                <tr><td>{{ $line['label'] }}</td><td class="num">{{ $line['amount'] }}</td></tr>
            @endforeach
            <tr class="grand"><td>Net pay</td><td class="num">{{ $payslip->net }}</td></tr>
        </tbody>
    </table>
    <p class="muted">Paid by {{ $payslip->pay_method }}. This document is confidential.</p>
</body>
</html>
