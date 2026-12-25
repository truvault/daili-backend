<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\TwoFactorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TwoFactorController extends Controller
{
    public function __construct(private readonly TwoFactorService $twoFactorService) {}

    public function status(): JsonResponse
    {
        return response()->json([
            'enabled' => auth()->user()->twoFactorEnabled(),
        ]);
    }

    public function setup(): JsonResponse
    {
        $data = $this->twoFactorService->generateSecret();

        return response()->json($data);
    }

    public function enable(Request $request): JsonResponse
    {
        $data = $request->validate([
            'secret' => 'required|string',
            'code' => 'required|string',
        ]);

        if (! $this->twoFactorService->verify($data['secret'], $data['code'])) {
            return response()->json(['message' => 'Invalid verification code. Please try again.'], 422);
        }

        $user = $request->user();
        $user->update([
            'two_factor_secret' => $data['secret'],
            'two_factor_confirmed_at' => now(),
            'two_factor_recovery_codes' => $this->twoFactorService->generateRecoveryCodes(),
        ]);

        return response()->json([
            'message' => 'Two-factor authentication enabled.',
            'enabled' => true,
            'recovery_codes' => $user->two_factor_recovery_codes,
        ]);
    }

    public function disable(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => 'required|string',
        ]);

        $user = $request->user();

        $verified = $user->twoFactorEnabled()
            ? $this->twoFactorService->verify($user->two_factor_secret, $data['code'])
            : false;

        if (! $verified && ! $this->twoFactorService->verifyRecoveryCode($user, $data['code'])) {
            return response()->json(['message' => 'Unable to verify. Check the code and try again.'], 422);
        }

        $user->update([
            'two_factor_secret' => null,
            'two_factor_confirmed_at' => null,
            'two_factor_recovery_codes' => null,
        ]);

        return response()->json(['message' => 'Two-factor authentication disabled.', 'enabled' => false]);
    }

    public function verifyLogin(Request $request): JsonResponse
    {
        $data = $request->validate([
            'temp_token' => 'required|string',
            'code' => 'required|string',
        ]);

        $payload = decrypt($data['temp_token']);
        if (($payload['expires'] ?? 0) < now()->timestamp) {
            return response()->json(['message' => 'Session expired. Please log in again.'], 422);
        }

        $user = User::find($payload['user_id'] ?? null);
        if (! $user) {
            return response()->json(['message' => 'Invalid login session.'], 401);
        }

        $verified = $user->twoFactorEnabled()
            ? $this->twoFactorService->verify($user->two_factor_secret, $data['code'])
            : false;

        if (! $verified && ! $this->twoFactorService->verifyRecoveryCode($user, $data['code'])) {
            return response()->json(['message' => 'Invalid verification code.'], 422);
        }

        if ($user->requiresAnchorRekyc()) {
            $user->resetKycForAnchor();
        }

        $token = $user->createToken('mobile')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->load('wallet', 'streak'),
        ]);
    }
}
