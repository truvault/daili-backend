<?php

namespace App\Jobs;

use App\Models\Streak;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class CheckStreakRiskJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function handle(): void
    {
        $atRisk = Streak::where('current_streak', '>', 3)
            ->where(fn($q) => $q
                ->whereNull('last_saved_date')
                ->orWhereDate('last_saved_date', '<', now()->toDateString())
            )
            ->with('user')
            ->get();

        Log::info("StreakCheck: {$atRisk->count()} users at risk");

        foreach ($atRisk as $streak) {
            Log::info("Streak risk: user={$streak->user_id} streak={$streak->current_streak}");
        }
    }
}