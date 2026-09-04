<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\WalletService;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\Hash;

class WalletController extends Controller
{
    public function __construct(private readonly WalletService $walletService) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $wallet = $this->walletService->getOrCreate($user);

        return response()->json([
            'wallet' => [
                'total_balance' => $wallet->total_balance,
                'saved_amount' => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'virtual_account' => $user->virtualAccount,
        ]);
    }

    public function ensureVirtualAccount(Request $request): JsonResponse
    {
        $va = $this->walletService->ensureVirtualAccount($request->user());

        return response()->json(['virtual_account' => $va]);
    }

    private function kycBlocked(): JsonResponse
    {
        return response()->json(['message' => 'KYC verification is required to perform this action.', 'kyc_required' => true], 403);
    }

    public function save(Request $request): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:100',
            'goal_id' => 'nullable|uuid|exists:savings_goals,id',
        ]);

        $amountKobo = (int)($request->amount * 100);
        try {
            $tx = $this->walletService->manualSave($request->user(), $amountKobo, $request->goal_id);
        } catch (\DomainException $e) {
            return $this->kycBlocked();
        }

        $wallet = $this->walletService->getOrCreate($request->user());
        $streak = $request->user()->streak()->first();

        return response()->json([
            'transaction' => $tx,
            'wallet' => [
                'total_balance' => $wallet->total_balance,
                'saved_amount' => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'streak' => $streak,
        ], 201);
    }

public function withdraw(Request $request): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:100',
            'pin' => 'required|string|size:6',
            'source' => 'required|in:wallet,goal',
            'goal_id' => 'nullable|uuid|exists:savings_goals,id',
            'account_number' => 'required|string',
            'bank_code' => 'required|string',
            'account_name' => 'required|string',
            'purpose' => 'required_if:source,goal|nullable|string',
            'terms_accepted' => 'boolean',
        ]);

        $user = $request->user();

        if (!$user->verifyPin($request->pin)) {
            return response()->json(['message' => 'Incorrect PIN.'], 422);
        }

        $amountKobo = (int)($request->amount * 100);
        $source = $request->source;

        try {
            if ($source === 'goal') {
                if (!$request->goal_id) {
                    return response()->json(['message' => 'Goal ID is required for goal withdrawal.'], 422);
                }

                $tx = $this->walletService->withdrawFromGoal(
                    $user,
                    $amountKobo,
                    $request->goal_id,
                    [
                        'account_number' => $request->account_number,
                        'bank_code' => $request->bank_code,
                        'account_name' => $request->account_name,
                    ],
                    $request->purpose ?? 'Goal withdrawal',
                    $request->terms_accepted ?? false
                );
            } else {
                $tx = $this->walletService->initiateWithdrawal($user, $amountKobo, [
                    'account_number' => $request->account_number,
                    'bank_code' => $request->bank_code,
                    'account_name' => $request->account_name,
                ]);
            }
        } catch (\DomainException $e) {
            return $this->kycBlocked();
        }


        return response()->json(['transaction' => $tx, 'message' => 'Withdrawal initiated.'], 201);
    }

    // Internal transfer: Saved → Available (no bank needed)
    public function transfer(Request $request): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:100',
            'pin' => 'required|string|size:6',
            'source' => 'required|in:saved,goal',
            'goal_id' => 'nullable|uuid|exists:savings_goals,id',
        ]);

        $user = $request->user();

        if (!$user->verifyPin($request->pin)) {
            return response()->json(['message' => 'Incorrect PIN.'], 422);
        }

        $amountKobo = (int)($request->amount * 100);

        try {
            $tx = $this->walletService->transferToAvailable(
                $user,
                $amountKobo,
                $request->source,
                $request->goal_id
            );
        } catch (\DomainException $e) {
            return $this->kycBlocked();
        }

        $wallet = $this->walletService->getOrCreate($user);

        return response()->json([
            'transaction' => $tx,
            'wallet' => [
                'total_balance' => $wallet->total_balance,
                'saved_amount' => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'message' => 'Transfer completed.',
        ], 201);
    }

    // TEST ONLY: Add funds to wallet
    public function fund(Request $request): JsonResponse
    {
        $request->validate(['amount' => 'required|numeric|min:1']);
        
        $wallet = $this->walletService->getOrCreate($request->user());
        $wallet->total_balance_kobo += (int)($request->amount * 100);
        $wallet->save();

        return response()->json([
            'message' => 'Wallet funded.',
            'wallet' => [
                'total_balance' => $wallet->total_balance,
                'saved_amount' => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
        ]);
    }

    // List Monnify-supported banks
    public function banks(Request $request): JsonResponse
    {
        try {
            $banks = $this->walletService->listBanks();
            return response()->json(['banks' => $banks]);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    // Resolve (name-enquiry) a beneficiary account
    public function resolve(Request $request): JsonResponse
    {
        $request->validate([
            'account_number' => 'required|string|size:10',
            'bank_code' => 'required|string',
            'save_beneficiary' => 'nullable|boolean',
        ]);

        try {
            $resolved = $this->walletService->resolveAccount(
                $request->user(),
                $request->account_number,
                $request->bank_code,
                $request->boolean('save_beneficiary')
            );
            return response()->json($resolved);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}