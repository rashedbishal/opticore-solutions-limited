<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
    body { font-family: Helvetica, Arial, sans-serif; color: #1e293b; font-size: 13px; margin: 40px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .muted { color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; }
    th, td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    td.num, th.num { text-align: right; }
    .grand td { font-weight: bold; border-top: 2px solid #1e293b; }
</style>
</head>
<body>
    <h1>Salary statement {{ $year }}</h1>
    <p class="muted">Opticore Solutions Limited</p>
    <p><strong>{{ $employee->full_name }}</strong> &middot; {{ $employee->employee_code }}</p>
    <table>
        <thead><tr><th>Month</th><th class="num">Net paid (BDT)</th></tr></thead>
        <tbody>
            @foreach($payslips as $payslip)
                <tr><td>{{ $payslip->run->period }}</td><td class="num">{{ $payslip->net }}</td></tr>
            @endforeach
            <tr class="grand"><td>Total</td><td class="num">{{ $total }}</td></tr>
        </tbody>
    </table>
</body>
</html>
