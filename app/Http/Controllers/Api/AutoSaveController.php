<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AutoSaveConfig;
use Illuminate\Http\{JsonResponse, Request};

class AutoSaveController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $config = $request->user()->autoSaveConfig;
        return response()->json(['config' => $config]);
    }

    public function update(Request $request): JsonResponse
    {
        $request->validate([
            'daily_amount' => 'required|numeric|min:100',
            'is_active' => 'boolean',
            'goal_id' => 'required|uuid|exists:savings_goals,id',
            'frequency' => 'nullable|in:daily,weekly,monthly',
        ]);

        $frequency = $request->input('frequency', 'daily');

        $config = AutoSaveConfig::updateOrCreate(
            ['user_id' => $request->user()->id],
            [
                'daily_amount_kobo' => (int)($request->daily_amount * 100),
                'is_active' => $request->input('is_active', true),
                'goal_id' => $request->goal_id,
                'frequency' => $frequency,
                'next_run_at' => $this->nextRun($frequency),
            ]
        );

        return response()->json(['config' => $config->fresh()]);
    }

    private function nextRun(string $frequency): \Illuminate\Support\Carbon
    {
        $base = now();

        $next = match ($frequency) {
            'weekly'   => $base->addWeek(),
            'monthly'  => $base->addMonth(),
            default    => $base->addDay(),
        };

        return $next->setHour(7)->setMinute(0)->setSecond(0);
    }
}