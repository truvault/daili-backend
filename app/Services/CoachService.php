<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class CoachService
{
    private const MAX_TOKENS = 120;
    private const CACHE_TTL = 3600;

    public function getMessage(User $user, string $trigger = 'post_save'): string
    {
        $cacheKey = "coach:{$user->id}:{$trigger}:" . now()->format('Y-m-d-H');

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
            $goalName = $topGoal ? $topGoal->name : 'no active goal';
            $goalSaved = $topGoal ? number_format($topGoal->saved_amount_kobo / 100) : '0';
            $goalTarget = $topGoal ? number_format($topGoal->target_amount_kobo / 100) : '0';
            $goalPercent = $topGoal ? $topGoal->progress_percentage : 0;
            
            $streakVal = $streak ? $streak->current_streak : 0;
            $longestVal = $streak ? $streak->longest_streak : 0;

            $prompt = "You are DAILI, a warm and encouraging savings coach for everyday Nigerians. ";
            $prompt .= "Language: {$lang}. User: {$user->full_name}. ";
            $prompt .= "Current streak: {$streakVal} days. Longest streak: {$longestVal} days. ";
            $prompt .= "Top goal: {$goalName} at {$goalPercent}% (₦{$goalSaved} of ₦{$goalTarget}). ";
            $prompt .= "Trigger: {$trigger}. ";
            $prompt .= "Write ONE short motivational message (max 2 sentences). Be specific, warm, never preachy. ";
            $prompt .= "For pidgin: use natural Nigerian Pidgin. For English: keep it simple.";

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
            'english' => [
                'post_save' => 'Great save! Every bit adds up to your goals.',
                'streak_risk' => "You haven't saved today yet. Keep your streak alive!",
                'goal_80' => "You're at 80% of your goal — don't stop now!",
                'default' => 'Consistency beats big amounts. Keep going!',
            ],
            'pidgin' => [
                'post_save' => 'You don save today! Every kobo dey count for your future.',
                'streak_risk' => 'You never save today. Even ₦100 go do — no break your streak!',
                'goal_80' => 'You don reach 80%! You dey nearly there — no stop now.',
                'default' => 'Small small, you go reach your goal. Keep saving!',
            ],
            'igbo' => [
                'post_save' => 'Ezigbo ọrụ! Ego ọ bụlya na-akwụsị maka ebe njem gị.',
                'streak_risk' => 'Ị chọpụtaghị taa.ọbụlagodi ₦100 — enweghị nkwụsị!',
                'goal_80' => 'I ruru 80%! I bi nso — gbooro!',
                'default' => 'Ndụ dị nro dị mkpa karịa ego dị ukwuu. Na-aga n\'ihu!',
            ],
            'yoruba' => [
                'post_save' => 'Aṣeyọri! Awọn owo Kekere ni yoo fa ọ lo oriṣiirisi.',
                'streak_risk' => 'Ko si yiọ si aiya loni. ₦100 kan ni yoo ṣe — ma ṣe dawọ!',
                'goal_80' => 'O ti de 80%! O ti sun mọ́ — má darapada mọ́!',
                'default' => 'Ara ara ni yoo mu olootu lo. Ma ṣe ki i ṣiṣẹ́!',
            ],
            'hausa' => [
                'post_save' => 'Sannu! Kowane kudi yana ƙiddesa ga makomar ka.',
                'streak_risk' => 'Babu yiọ si aiya yau. ₦100 guda yana — kada rufe layi!',
                'goal_80' => 'Ka kai 80%! Kana da kusa — kada tsayawa!',
                'default' => 'Kullum yana fi babba. Ci gaba!',
            ],
        ];

        // Map frontend language codes to fallback keys
        $key = $lang === 'en' ? 'english' : ($messages[$lang] ?? 'english');
        
        if (is_array($key)) {
            return $key[$trigger] ?? $key['default'];
        }
        
        return $messages[$key][$trigger] ?? $messages['english']['default'];
    }
}