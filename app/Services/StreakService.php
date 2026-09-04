<?php

namespace App\Services;

use App\Models\{Streak, User};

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
            return $streak;
        }

        $yesterday = now()->subDay()->toDateString();

        if ($streak->last_saved_date?->toDateString() === $yesterday) {
            $newCurrent = $streak->current_streak + 1;
        } else {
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