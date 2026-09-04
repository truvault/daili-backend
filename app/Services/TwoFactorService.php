<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorService
{
    private Google2FA $google2fa;

    public function __construct()
    {
        $this->google2fa = new Google2FA();
    }

    public function generateSecret(): array
    {
        $secret = $this->google2fa->generateSecretKey();
        $account = auth()->user()->email ?? 'user@daili.app';
        $qrUrl = 'otpauth://totp/'.rawurlencode('DAILI').':'.rawurlencode($account)
            .'?secret='.$secret.'&issuer='.rawurlencode('DAILI')
            .'&algorithm=SHA1&digits=6&period=30';
        $qrImage = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&qzone=1&data='.urlencode($qrUrl);

        return [
            'secret' => $secret,
            'qr'     => $qrImage,
            'otpauth'=> $qrUrl,
        ];
    }

    public function verify(string $secret, string $code, int $window = 4): bool
    {
        $code = preg_replace('/\s+/', '', $code);
        return $this->google2fa->verifyKey($secret, $code, $window);
    }

    public function generateRecoveryCodes(int $count = 10): array
    {
        $codes = [];
        $symbols = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        for ($i = 0; $i < $count; $i++) {
            $codes[] = Str::upper('DAILI-'.implode('-', array_map(function () use ($symbols) {
                return substr(str_shuffle($symbols), 0, 4);
            }, range(1, 2))));
        }
        return $codes;
    }

    public function verifyRecoveryCode(User $user, string $code): bool
    {
        $codes = $user->two_factor_recovery_codes ?? [];
        $index = array_search(strtoupper(trim($code)), $codes, true);
        if ($index === false) {
            return false;
        }
        unset($codes[$index]);
        $user->update(['two_factor_recovery_codes' => array_values($codes)]);
        return true;
    }
}
