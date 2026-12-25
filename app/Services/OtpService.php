<?php

namespace App\Services;

use App\Mail\OtpMail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class OtpService
{
    private const OTP_TTL_MINUTES = 5;
    private const MAX_ATTEMPTS = 3;
    private const MAX_REQUESTS_PER_HOUR = 15;

    public function generate(string $email, string $purpose): string
    {
        $recentCount = DB::table('otp_codes')
            ->where('email', $email)
            ->where('purpose', $purpose)
            ->where('created_at', '>=', now()->subHour())
            ->count();

        if ($recentCount >= self::MAX_REQUESTS_PER_HOUR) {
            throw new \DomainException('Too many OTP requests. Please try again later.');
        }

        DB::table('otp_codes')
            ->where('email', $email)
            ->where('purpose', $purpose)
            ->where('is_used', false)
            ->update(['is_used' => true]);

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('otp_codes')->insert([
            'id' => \Str::uuid(),
            'email' => $email,
            'code' => $code,
            'purpose' => $purpose,
            'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->sendEmail($email, $code, $purpose);

        return $code;
    }

    public function verify(string $email, string $code, string $purpose): bool
    {
        $otp = DB::table('otp_codes')
            ->where('email', $email)
            ->where('purpose', $purpose)
            ->where('is_used', false)
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->first();

        if (!$otp) return false;

        if ($otp->attempts >= self::MAX_ATTEMPTS) {
            throw new \DomainException('OTP expired. Please request a new one.');
        }

        DB::table('otp_codes')->where('id', $otp->id)->increment('attempts');

        if ($otp->code !== $code) return false;

        DB::table('otp_codes')->where('id', $otp->id)->update(['is_used' => true]);

        return true;
    }

    private function sendEmail(string $email, string $code, string $purpose): void
    {
        try {
            Mail::to($email)->send(new OtpMail($code, $purpose));
        } catch (\Throwable $e) {
            Log::error("OTP email failed for {$email}: {$e->getMessage()}");
        }

        Log::info("OTP for {$email} ({$purpose}): {$code}");
    }
}
