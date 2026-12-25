<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\WalletService;
use App\Support\CustomerWording;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WalletController extends Controller
{
    public function __construct(private readonly WalletService $walletService) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'wallet' => $this->walletService->walletSnapshot($user),
            'virtual_account' => $this->presentAccount($user->virtualAccount),
        ]);
    }

    public function ensureVirtualAccount(Request $request): JsonResponse
    {
        try {
            $va = $this->walletService->ensureVirtualAccount($request->user());
        } catch (\DomainException $e) {
            return response()->json([
                'message' => $this->safeMessage($e),
                'kyc_required' => $request->user()->kyc_status !== 'verified',
            ], $e->getCode() ?: 422);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'Could not create your account right now. Please try again.'], 502);
        }

        return response()->json(['virtual_account' => $this->presentAccount($va)]);
    }

    private function kycBlocked(): JsonResponse
    {
        return response()->json(['message' => 'KYC verification is required to perform this action.', 'kyc_required' => true], 403);
    }

    public function save(Request $request): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:100',
            'goal_id' => 'required|uuid|exists:savings_goals,id',
        ]);

        $amountKobo = (int) ($request->amount * 100);
        try {
            $tx = $this->walletService->manualSave($request->user(), $amountKobo, $request->goal_id);
        } catch (\DomainException $e) {
            return $e->getCode() === 403
                ? $this->kycBlocked()
                : response()->json(['message' => $this->safeMessage($e)], 422);
        }

        $streak = $request->user()->streak()->first();

        return response()->json([
            'transaction' => $tx,
            'wallet' => $this->walletService->walletSnapshot($request->user()),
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

        if (! $user->verifyPin($request->pin)) {
            return response()->json(['message' => 'Incorrect PIN.'], 422);
        }

        $amountKobo = (int) ($request->amount * 100);
        $source = $request->source;

        try {
            if ($source === 'goal') {
                if (! $request->goal_id) {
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
            return $e->getCode() === 403
                ? $this->kycBlocked()
                : response()->json(['message' => $this->safeMessage($e)], 422);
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

        if (! $user->verifyPin($request->pin)) {
            return response()->json(['message' => 'Incorrect PIN.'], 422);
        }

        $amountKobo = (int) ($request->amount * 100);

        try {
            $tx = $this->walletService->transferToAvailable(
                $user,
                $amountKobo,
                $request->source,
                $request->goal_id
            );
        } catch (\DomainException $e) {
            return $e->getCode() === 403
                ? $this->kycBlocked()
                : response()->json(['message' => $this->safeMessage($e)], 422);
        }

        return response()->json([
            'transaction' => $tx,
            'wallet' => $this->walletService->walletSnapshot($user),
            'message' => 'Transfer completed.',
        ], 201);
    }

    // Send to another Daili user (instant internal P2P)
    public function send(Request $request): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:100',
            'pin' => 'required|string|size:6',
            'recipient' => 'required|string|max:190',
            'source' => 'required|in:wallet,saved,goal',
            'goal_id' => 'nullable|uuid|exists:savings_goals,id',
        ]);

        $user = $request->user();

        if (! $user->verifyPin($request->pin)) {
            return response()->json(['message' => 'Incorrect PIN.'], 422);
        }

        $recipientKey = mb_strtolower(trim($request->recipient));
        $recipient = User::where('email', $recipientKey)
            ->orWhereRaw('LOWER(phone) = ?', [$recipientKey])
            ->first();

        if (! $recipient) {
            return response()->json(['message' => 'Recipient not found. Enter a registered phone number or email.'], 422);
        }
        if ($recipient->id === $user->id) {
            return response()->json(['message' => 'You cannot send money to yourself.'], 422);
        }

        $amountKobo = (int) ($request->amount * 100);

        try {
            $tx = $this->walletService->sendToUser(
                $user,
                $recipient,
                $amountKobo,
                $request->source,
                $request->goal_id
            );
        } catch (\DomainException $e) {
            if ($e->getCode() === 403) {
                return $this->kycBlocked();
            }

            return response()->json(['message' => $this->safeMessage($e)], 422);
        }

        return response()->json([
            'transaction' => $tx,
            'wallet' => $this->walletService->walletSnapshot($user),
            'message' => 'Sent successfully.',
        ], 201);
    }

    // List banks supported by Anchor
    public function banks(Request $request): JsonResponse
    {
        try {
            $banks = $this->walletService->listBanks();

            return response()->json(['banks' => $banks]);
        } catch (\Exception $e) {
            return response()->json(['message' => $this->safeMessage($e)], 422);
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
            return response()->json(['message' => $this->safeMessage($e)], 422);
        }
    }

    // Resolve a Daili user by phone or email (P2P auto-fill)
    public function resolveUser(Request $request): JsonResponse
    {
        $request->validate(['recipient' => 'required|string|max:190']);

        $key = mb_strtolower(trim($request->recipient));
        $recipient = User::where('email', $key)
            ->orWhereRaw('LOWER(phone) = ?', [$key])
            ->first();

        if (! $recipient) {
            return response()->json(['message' => 'Recipient not found. Enter a registered phone number or email.'], 404);
        }

        return response()->json([
            'user' => [
                'id' => $recipient->id,
                'full_name' => $recipient->full_name,
                'phone' => $recipient->phone,
                'email' => $recipient->email,
                'avatar_url' => $recipient->avatar_url,
            ],
        ]);
    }

    private function presentAccount(mixed $account): mixed
    {
        if (! $account) {
            return $account;
        }

        $data = is_array($account) ? $account : $account->toArray();
        $data['bank_name'] = CustomerWording::clean($data['bank_name'] ?? null);

        return $data;
    }

    private function safeMessage(\Throwable $e): string
    {
        if ($e instanceof \App\Services\Payment\Anchor\AnchorApiException) {
            return 'The bank service is temporarily unavailable. Please try again.';
        }

        return (string) CustomerWording::clean($e->getMessage());
    }
}
