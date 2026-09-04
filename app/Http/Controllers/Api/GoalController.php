<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavingsGoal;
use Illuminate\Http\{JsonResponse, Request};

class GoalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $goals = $request->user()->savingsGoals()
            ->whereIn('status', ['active', 'paused'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn($g) => $this->format($g));

        return response()->json(['goals' => $goals]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:60',
            'target_amount' => 'required|numeric|min:500',
            'deadline' => 'nullable|date|after:today',
            'lock_type' => 'nullable|in:soft,hard',
        ]);

        $goal = SavingsGoal::create([
            'user_id' => $request->user()->id,
            'name' => $request->name,
            'target_amount_kobo' => (int)($request->target_amount * 100),
            'deadline' => $request->deadline,
            'lock_type' => $request->lock_type ?? 'hard',
            'locked_at' => now(),
            'lock_end_date' => $request->deadline,
        ]);

        return response()->json(['goal' => $this->format($goal)], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $goal = SavingsGoal::where('id', $id)->where('user_id', $request->user()->id)->firstOrFail();
        return response()->json(['goal' => $this->format($goal)]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        SavingsGoal::where('id', $id)->where('user_id', $request->user()->id)->firstOrFail()->delete();
        return response()->json(['message' => 'Goal deleted.']);
    }

    private function format(SavingsGoal $g): array
    {
        $remaining = $g->remaining_kobo / 100;
        $dailyNeeded = null;

        if ($g->deadline) {
            $daysLeft = now()->diffInDays($g->deadline, false);
            $dailyNeeded = $daysLeft > 0 ? round($remaining / $daysLeft) : null;
        }

        return [
            'id' => $g->id,
            'name' => $g->name,
            'target_amount' => $g->target_amount_kobo / 100,
            'saved_amount' => $g->saved_amount_kobo / 100,
            'remaining' => $remaining,
            'progress_percentage' => $g->progress_percentage,
            'deadline' => $g->deadline?->toDateString(),
            'daily_needed' => $dailyNeeded,
            'status' => $g->status,
            'completed_at' => $g->completed_at,
            'lock_type' => $g->lock_type,
            'is_locked' => $g->isLocked(),
            'is_soft_locked' => $g->isSoftLocked(),
            'is_hard_locked' => $g->isHardLocked(),
            'terms_accepted' => $g->terms_accepted,
            'withdrawal_fee_percent' => $g->getWithdrawalFeePercentage(),
        ];
    }
}