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
            'goal_id' => 'nullable|uuid|exists:savings_goals,id',
        ]);

        $config = AutoSaveConfig::updateOrCreate(
            ['user_id' => $request->user()->id],
            [
                'daily_amount_kobo' => (int)($request->daily_amount * 100),
                'is_active' => $request->input('is_active', true),
                'goal_id' => $request->goal_id,
                'next_run_at' => now()->addDay()->setHour(7)->setMinute(0)->setSecond(0),
            ]
        );

        return response()->json(['config' => $config]);
    }
}