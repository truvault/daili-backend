<?php

// ============================================================
// app/Services/StreakService.php
// ============================================================

namespace App\Services;

use App\Models\Streak;
use App\Models\User;

class StreakService
{
    public function recordSave(User $user): Streak
    {
        $streak = Streak::firstOrCreate(
            ['user_id' => $user->id],
            ['current_streak' => 0, 'longest_streak' => 0]
        );

        $today = now()->toDateString();

        if ($streak->last_saved_date?->toDateString() === $today) {
            // Already saved today — no change
            return $streak;
        }

        $yesterday = now()->subDay()->toDateString();

        if ($streak->last_saved_date?->toDateString() === $yesterday) {
            // Consecutive day — increment
            $newCurrent = $streak->current_streak + 1;
        } else {
            // Streak broken — restart
            $newCurrent = 1;
        }

        $streak->update([
            'current_streak' => $newCurrent,
            'longest_streak' => max($streak->longest_streak, $newCurrent),
            'last_saved_date' => $today,
        ]);

        return $streak->fresh();
    }

    public function checkBrokenStreaks(): void
    {
        // Called by nightly cron at 11pm WAT
        // Notify users whose last save was more than 1 day ago and have a streak > 3
        Streak::where('current_streak', '>', 3)
            ->whereDate('last_saved_date', '<', now()->toDateString())
            ->with('user')
            ->chunk(100, function ($streaks) {
                foreach ($streaks as $streak) {
                    // dispatch(new SendStreakRiskNotification($streak->user));
                }
            });
    }
}

// ============================================================
// app/Services/CoachService.php
// ============================================================

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class CoachService
{
    private const MAX_TOKENS = 120;

    private const CACHE_TTL = 3600; // 1 hour

    public function getMessage(User $user, string $trigger = 'post_save'): string
    {
        $cacheKey = "coach:{$user->id}:{$trigger}:".now()->format('Y-m-d-H');

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($user, $trigger) {
            return $this->callApi($user, $trigger);
        });
    }

    private function callApi(User $user, string $trigger): string
    {
        try {
            $wallet = $user->wallet;
            $streak = $user->streak;
            $goals = $user->savingsGoals()->where('status', 'active')->get();
            $topGoal = $goals->first();

            $lang = $user->preferred_language === 'pidgin' ? 'Nigerian Pidgin English' : 'simple English';
            $goalCtx = $topGoal
                ? "{$topGoal->name} goal at {$topGoal->progress_percentage}% (₦".number_format($topGoal->saved_amount_kobo / 100).' of ₦'.number_format($topGoal->target_amount_kobo / 100).')'
                : 'no active goal';

            $currentStreak = $streak?->current_streak ?? 0;
            $longestStreak = $streak?->longest_streak ?? 0;

            $prompt = <<<PROMPT
You are DAILI, a warm and encouraging savings coach for everyday Nigerians.
Language: {$lang}
User: {$user->full_name}
Current streak: {$currentStreak} days
Longest streak: {$longestStreak} days
Top goal: {$goalCtx}
Trigger: {$trigger}

Write ONE short motivational message (max 2 sentences). Be specific, warm, never preachy.
For pidgin: use natural Nigerian Pidgin (e.g. "You don save today?", "Na only ₦X remain").
For English: keep it simple and human.
PROMPT;

            $response = Http::withHeaders([
                'x-api-key' => config('services.anthropic.key'),
                'anthropic-version' => '2023-06-01',
                'content-type' => 'application/json',
            ])->post('https://api.anthropic.com/v1/messages', [
                'model' => config('services.anthropic.model', 'claude-sonnet-4-20250514'),
                'max_tokens' => self::MAX_TOKENS,
                'messages' => [['role' => 'user', 'content' => $prompt]],
            ])->json();

            return $response['content'][0]['text'] ?? $this->fallback($trigger, $user->preferred_language);

        } catch (\Exception $e) {
            Log::warning("CoachService API error: {$e->getMessage()}");

            return $this->fallback($trigger, $user->preferred_language);
        }
    }

    private function fallback(string $trigger, string $lang): string
    {
        $messages = [
            'pidgin' => [
                'post_save' => 'You don save today! Every kobo dey count for your future.',
                'streak_risk' => 'You never save today. Even ₦100 go do — no break your streak!',
                'goal_80' => 'You don reach 80%! You dey nearly there — no stop now.',
                'default' => 'Small small, you go reach your goal. Keep saving!',
            ],
            'en' => [
                'post_save' => 'Great save! Every bit adds up to your goals.',
                'streak_risk' => "You haven't saved today yet. Keep your streak alive!",
                'goal_80' => "You're at 80% of your goal — don't stop now!",
                'default' => 'Consistency beats big amounts. Keep going!',
            ],
        ];

        return $messages[$lang][$trigger] ?? $messages[$lang]['default'];
    }
}

// ============================================================
// app/Services/OtpService.php
// ============================================================

namespace App\Services;

use Illuminate\Support\Facades\Log;

class OtpService
{
    private const OTP_TTL_MINUTES = 5;

    private const MAX_ATTEMPTS = 3;

    private const MAX_REQUESTS_PER_HOUR = 3;

    public function generate(string $phone, string $purpose): string
    {
        // Rate limit: max 3 OTP requests per hour
        $recentCount = \DB::table('otp_codes')
            ->where('phone', $phone)
            ->where('purpose', $purpose)
            ->where('created_at', '>=', now()->subHour())
            ->count();

        if ($recentCount >= self::MAX_REQUESTS_PER_HOUR) {
            throw new \DomainException('Too many OTP requests. Please try again later.');
        }

        // Invalidate old OTPs
        \DB::table('otp_codes')
            ->where('phone', $phone)
            ->where('purpose', $purpose)
            ->where('is_used', false)
            ->update(['is_used' => true]);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        \DB::table('otp_codes')->insert([
            'id' => \Str::uuid(),
            'phone' => $phone,
            'code' => $code,
            'purpose' => $purpose,
            'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->sendSms($phone, $code);

        return $code; // Only returned in tests/dev; not exposed to API
    }

    public function verify(string $phone, string $code, string $purpose): bool
    {
        $otp = \DB::table('otp_codes')
            ->where('phone', $phone)
            ->where('purpose', $purpose)
            ->where('is_used', false)
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->first();

        if (! $otp) {
            return false;
        }

        if ($otp->attempts >= self::MAX_ATTEMPTS) {
            throw new \DomainException('OTP expired. Please request a new one.');
        }

        \DB::table('otp_codes')->where('id', $otp->id)->increment('attempts');

        if ($otp->code !== $code) {
            return false;
        }

        \DB::table('otp_codes')->where('id', $otp->id)->update(['is_used' => true]);

        return true;
    }

    private function sendSms(string $phone, string $code): void
    {
        // TODO: integrate Termii or Africa's Talking
        Log::info("OTP for {$phone}: {$code}"); // Dev log only
    }
}
