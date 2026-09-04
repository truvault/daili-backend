<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\WalletService;
use Illuminate\Http\{JsonResponse, Request};

class DashboardController extends Controller
{
    public function __construct(private readonly WalletService $walletService) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load(['wallet', 'streak', 'autoSaveConfig', 'virtualAccount']);
        $wallet = $this->walletService->getOrCreate($user);

        $goals = $user->savingsGoals()
            ->where('status', 'active')
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn($g) => [
                'id' => $g->id,
                'name' => $g->name,
                'progress_percentage' => $g->progress_percentage,
                'saved_amount' => $g->saved_amount_kobo / 100,
                'target_amount' => $g->target_amount_kobo / 100,
                'lock_type' => $g->lock_type,
                'is_hard_locked' => $g->isHardLocked(),
                'terms_accepted' => $g->terms_accepted,
                'withdrawal_fee_percent' => $g->getWithdrawalFeePercentage(),
            ]);

        $recentTx = $user->transactions()->limit(5)->get();

        return response()->json([
            'user' => ['full_name' => $user->full_name, 'preferred_language' => $user->preferred_language],
            'wallet' => [
                'total_balance' => $wallet->total_balance,
                'saved_amount' => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'streak' => $user->streak,
            'goals' => $goals,
            'recent_transactions' => $recentTx,
            'auto_save' => $user->autoSaveConfig,
            'virtual_account' => $user->virtualAccount,
        ]);
    }
}