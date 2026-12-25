<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Services\Payment\Anchor\AnchorApiException;
use App\Services\VtuService;
use App\Support\CustomerWording;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VtuController extends Controller
{
    public function __construct(private readonly VtuService $vtu) {}

    public function billers(Request $request): JsonResponse
    {
        $category = (string) $request->query('category', 'airtime');

        if (! in_array($category, VtuService::CATEGORIES, true)) {
            return response()->json(['message' => 'Unsupported VTU category.'], 422);
        }

        try {
            return response()->json(['billers' => $this->vtu->billers($category)]);
        } catch (AnchorApiException $e) {
            report($e);

            return response()->json($this->providerError($e), $this->providerErrorStatus($e));
        }
    }

    public function products(string $billerId): JsonResponse
    {
        try {
            return response()->json(['products' => $this->vtu->products($billerId)]);
        } catch (AnchorApiException $e) {
            report($e);

            return response()->json($this->providerError($e), $this->providerErrorStatus($e));
        }
    }

    public function index(Request $request): JsonResponse
    {
        $transactions = Transaction::where('user_id', $request->user()->id)
            ->where('type', 'vtu')
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        return response()->json(['transactions' => $transactions]);
    }

    public function validateCustomer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category' => 'required|in:electricity,cable',
            'biller_id' => 'required|string|max:80',
            'product_slug' => 'required|string|max:120',
            'customer_reference' => 'required|string|max:30',
        ]);

        try {
            $result = $this->vtu->validateCustomer(
                $data['category'],
                $data['biller_id'],
                $data['product_slug'],
                $data['customer_reference'],
            );

            return response()->json($result);
        } catch (AnchorApiException $e) {
            report($e);

            return response()->json($this->providerError($e), $this->providerErrorStatus($e));
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode() ?: 422);
        }
    }

    public function purchase(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category' => 'required|in:'.implode(',', VtuService::CATEGORIES),
            'biller_id' => 'required|string|max:80',
            'product_slug' => 'required_if:category,data,electricity,cable|nullable|string|max:120',
            'phone_number' => 'required_if:category,airtime,data|nullable|string|max:20',
            'customer_reference' => 'required_if:category,electricity,cable|nullable|string|max:30',
            'customer_name' => 'nullable|string|max:120',
            'customer_address' => 'nullable|string|max:255',
            'meter_type' => 'nullable|string|max:40',
            'subscription_type' => 'nullable|string|max:40',
            'amount' => 'required_if:category,airtime|nullable|numeric|min:1',
            'selling_price' => 'nullable|numeric|min:1',
            'buyer_name' => 'nullable|string|max:120',
            'pin' => 'required|digits:6',
            'idempotency_key' => 'nullable|string|max:80',
        ]);

        $payload = [
            'category' => $data['category'],
            'biller_id' => $data['biller_id'],
            'product_slug' => $data['product_slug'] ?? null,
            'phone_number' => $data['phone_number'] ?? ($data['customer_reference'] ?? ''),
            'customer_reference' => $data['customer_reference'] ?? null,
            'customer_name' => $data['customer_name'] ?? null,
            'customer_address' => $data['customer_address'] ?? null,
            'meter_type' => $data['meter_type'] ?? null,
            'subscription_type' => $data['subscription_type'] ?? null,
            'amount_kobo' => isset($data['amount']) ? (int) round($data['amount'] * 100) : null,
            'selling_price_kobo' => isset($data['selling_price']) ? (int) round($data['selling_price'] * 100) : null,
            'buyer_name' => $data['buyer_name'] ?? null,
            'pin' => $data['pin'],
            'idempotency_key' => $data['idempotency_key'] ?? null,
        ];

        try {
            $tx = $this->vtu->purchase($request->user(), $payload);

            return response()->json([
                'message' => $tx->status === 'completed'
                    ? 'Purchase successful.'
                    : 'Purchase is being processed.',
                'transaction' => $tx,
            ], 201);
        } catch (AnchorApiException $e) {
            report($e);

            return response()->json($this->providerError($e), $this->providerErrorStatus($e));
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode() ?: 422);
        }
    }

    private function providerError(AnchorApiException $e): array
    {
        $detail = strtolower($e->providerDetail() ?? $e->getMessage());

        if (str_contains($detail, 'insufficient balance')) {
            return [
                'message' => 'Bill payments are temporarily unavailable because the provider balance is insufficient. Please try again shortly.',
                'error_code' => 'provider_insufficient_balance',
            ];
        }

        if ($e->statusCode() === 0) {
            return [
                'message' => 'The bill payment provider is unreachable right now. Please try again.',
                'error_code' => 'provider_unavailable',
            ];
        }

        if (in_array($e->statusCode(), [400, 409, 422], true)) {
            $detail = (string) CustomerWording::clean($e->providerDetail());

            return [
                'message' => $detail
                    ?: 'The provider could not complete this purchase. Check the phone number and plan, then try again.',
                'error_code' => 'provider_validation_error',
            ];
        }

        return [
            'message' => 'This purchase could not be completed right now. Please try again later.',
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
