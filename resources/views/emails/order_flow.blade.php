<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
    .header { padding: 28px 32px; text-align: center; background: linear-gradient(135deg, #4c1d95, #7c3aed); }
    .header h1 { color: #fff; font-size: 20px; font-weight: 700; margin: 0; }
    .body { padding: 28px 32px; }
    .greeting { font-size: 15px; margin: 0 0 14px; }
    .line { font-size: 14px; color: #4b5563; line-height: 1.7; margin: 0 0 10px; }
    .button-wrap { text-align: center; margin: 24px 0 4px; }
    .button { display: inline-block; background: linear-gradient(135deg, #7c3aed, #4f46e5); color: #fff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 28px; border-radius: 10px; }
    .footer { background: #f8fafc; padding: 18px 32px; text-align: center; font-size: 12px; color: #9ca3af; border-top: 1px solid #e2e8f0; }
</style>
</head>
<body>
<div class="card">
    <div class="header"><h1>{{ $headline }}</h1></div>
    <div class="body">
        <p class="greeting">Hi {{ $recipientName }},</p>
        @foreach($lines as $line)
            <p class="line">{{ $line }}</p>
        @endforeach
        <div class="button-wrap"><a class="button" href="{{ $actionUrl }}">{{ $actionLabel }}</a></div>
    </div>
    <div class="footer">Opticore Solutions Limited &mdash; Digital Agency, Bangladesh</div>
</div>
</body>
</html>
