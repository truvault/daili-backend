<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Payment\Anchor\AnchorApiException;
use App\Services\Payment\Anchor\AnchorOnboardingService;
use App\Support\CustomerWording;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KycController extends Controller
{
    public function __construct(private readonly AnchorOnboardingService $onboarding) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $request->user()->fresh(),
            'kyc' => [
                'status' => $request->user()->kyc_status,
                'provider' => $request->user()->kyc_provider,
                'level' => $request->user()->kyc_level,
                'submitted_at' => $request->user()->kyc_submitted_at,
                'verified_at' => $request->user()->kyc_verified_at,
                'rejection_reason' => $request->user()->kyc_rejection_reason,
                'profile_complete' => $request->user()->kycProfileComplete(),
            ],
        ]);
    }

    public function submit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bvn' => 'required|digits:11',
            'date_of_birth' => 'required|date|before:today',
            'gender' => 'required|in:male,female,other,Male,Female,Other',
            'address_line_1' => 'required|string|max:255',
            'address_line_2' => 'nullable|string|max:255',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'postal_code' => 'nullable|string|max:20',
            'country' => 'nullable|string|size:2',
            'document_type' => 'nullable|string|max:50',
            'document_number' => 'nullable|string|max:100',
            'document_expiry' => 'nullable|date|after:today',
        ]);

        $user = $request->user();

        try {
            $result = $this->onboarding->submitIndividualKyc($user, $validated);

            return response()->json([
                'message' => $result['message'] ?? 'Your identity documents have been submitted for review.',
                'kyc_status' => $user->fresh()->kyc_status,
                'user' => $user->fresh(),
            ]);
        } catch (AnchorApiException $e) {
            report($e);

            return response()->json($this->providerError($e), $this->providerErrorStatus($e));
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode() ?: 422);
        }
    }

    public function sync(Request $request): JsonResponse
    {
        try {
            $status = $this->onboarding->syncKycStatus($request->user());

            return response()->json([
                'kyc_status' => $status,
                'user' => $request->user()->fresh(),
            ]);
        } catch (AnchorApiException $e) {
            report($e);

            return response()->json($this->providerError($e), $this->providerErrorStatus($e));
        }
    }

    private function providerError(AnchorApiException $e): array
    {
        $detail = strtolower($e->providerDetail() ?? $e->getMessage());

        if (str_contains($detail, 'insufficient balance')) {
            return [
                'message' => 'Balance is insufficient.',
                'error_code' => 'provider_insufficient_balance',
            ];
        }

        if ($e->statusCode() === 0) {
            return [
                'message' => 'The identity provider is unreachable right now. Please try again.',
                'error_code' => 'provider_unavailable',
            ];
        }

        if (in_array($e->statusCode(), [400, 409, 422], true)) {
            return [
                'message' => CustomerWording::clean($e->providerDetail())
                    ?: 'The identity provider could not verify these details. Check your BVN, date of birth and gender, then try again.',
                'error_code' => 'provider_validation_error',
            ];
        }

        return [
            'message' => 'Identity verification could not be completed right now. Please try again later.',
            'error_code' => 'provider_error',
        ];
    }

    private function providerErrorStatus(AnchorApiException $e): int
    {
        $detail = strtolower($e->providerDetail() ?? $e->getMessage());

        if (str_contains($detail, 'insufficient balance') || $e->statusCode() === 0) {
            return 503;
        }

        if (in_array($e->statusCode(), [400, 409, 422], true)) {
            return 422;
        }

        return 502;
    }
}
