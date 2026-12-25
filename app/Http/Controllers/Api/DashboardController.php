<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ActivityFeedService;
use App\Services\BusinessService;
use App\Services\WalletService;
use App\Support\CustomerWording;
use App\Support\TenantPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(
        private readonly WalletService $walletService,
        private readonly BusinessService $businessService,
        private readonly ActivityFeedService $activityFeed,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load(['wallet', 'streak', 'autoSaveConfig', 'virtualAccount']);

        $goals = $user->savingsGoals()
            ->where('status', 'active')
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn ($g) => [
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

        $recentTx = $user->transactions()->limit(5)->get()->map(function ($tx) {
            $data = $tx->toArray();
            $data['description'] = CustomerWording::clean($data['description'] ?? null);

            return $data;
        });
        $anchor = $this->walletService->anchorLedgerKobo($user);

        return response()->json([
            'user' => ['full_name' => $user->full_name, 'preferred_language' => $user->preferred_language],
            'wallet' => [
                ...$this->walletService->walletSnapshot($user),
                'anchor_inflow' => $anchor['inflow_kobo'] / 100,
                'anchor_outflow' => $anchor['outflow_kobo'] / 100,
                'provider' => 'anchor',
            ],
            'streak' => $user->streak,
            'goals' => $goals,
            'recent_transactions' => $recentTx,
            'auto_save' => $user->autoSaveConfig,
            'virtual_account' => $user->virtualAccount ? array_merge($user->virtualAccount->toArray(), [
                'bank_name' => CustomerWording::clean($user->virtualAccount->bank_name),
            ]) : null,
            'business' => $this->businessPayload(),
        ]);
    }

    public function recentActivity(Request $request): JsonResponse
    {
        $context = $this->tenant();
        $user = $request->user();

        $activities = $this->activityFeed->recent(
            userId: $user->id,
            businessId: $context->hasTenant() ? $context->businessId() : null,
            locationIds: $context->hasTenant() ? $context->locationIds() : null,
            recordedBy: $this->ledgerRecordedBy(),
            limit: (int) min(100, max(1, $request->integer('limit', 30))),
        );

        return response()->json(['activities' => $activities]);
    }

    private function businessPayload(): ?array
    {
        $context = $this->tenant();

        if (! $context->hasTenant()) {
            return null;
        }

        $locations = $context->business()->locations()
            ->where('is_active', true)
            ->whereIn('id', $context->locationIds())
            ->orderBy('name')
            ->get();

        $summary = null;

        if ($context->allLocations() || $context->locationId()) {
            $summary = $this->businessService->dailySummary(
                $context->scope(),
                null,
                $this->ledgerRecordedBy(),
            );
        }

        return [
            'business' => [
                'id' => $context->business()->id,
                'name' => $context->business()->name,
                'currency' => $context->business()->currency,
            ],
            'location' => $context->location() ? TenantPresenter::location($context->location()) : null,
            'all_locations' => $context->allLocations(),
            'role' => $context->membership()?->role,
            'locations' => $locations->map(fn ($l) => TenantPresenter::location($l))->values(),
            'summary' => $summary,
        ];
    }
}
