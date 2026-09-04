<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DAILI Verification Code</title>
</head>
<body style="margin:0;padding:0;background:#f5f6f8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:440px;background:#ffffff;border-radius:16px;overflow:hidden;">
                    <tr>
                        <td align="center" style="background:#7C5CFF;padding:32px 24px;">
                            <div style="font-size:28px;font-weight:700;color:#ffffff;">DAILI</div>
                            <div style="color:#dcd0ff;font-size:14px;margin-top:4px;">Save small, build big.</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:28px 24px;text-align:center;">
                            <div style="font-size:18px;font-weight:600;color:#16181d;margin-bottom:6px;">Your verification code</div>
                            <div style="color:#6b7280;font-size:14px;margin-bottom:20px;">
                                Use this code to {{ $purpose === 'login' ? 'log in' : 'create your account' }}. It expires in 5 minutes.
                            </div>
                            <div style="font-size:36px;font-weight:700;letter-spacing:10px;color:#16181d;background:#f1f2f5;border-radius:12px;padding:16px 8px;">{{ $code }}</div>
                            <div style="color:#9ca3af;font-size:12px;margin-top:20px;">If you didn't request this, you can safely ignore this email.</div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
