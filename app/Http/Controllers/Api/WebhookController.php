<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\{Transaction, User, VirtualAccount};
use App\Services\WalletService;
use App\Services\Payment\PaymentManager;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\Log;

class WebhookController extends Controller
{
    public function __construct(
        private readonly WalletService $walletService,
        private readonly PaymentManager $paymentManager,
    ) {}

    public function paystack(Request $request): JsonResponse
    {
        return $this->handle($request, 'paystack', $request->header('x-paystack-signature'));
    }

    public function flutterwave(Request $request): JsonResponse
    {
        return $this->handle($request, 'flutterwave', $request->header('verif-hash'));
    }

    public function monnify(Request $request): JsonResponse
    {
        return $this->handle($request, 'monnify', $request->header('monnify-signature'));
    }

    private function handle(Request $request, string $provider, ?string $sig): JsonResponse
    {
        $rawPayload = $request->getContent();

        if (!$this->paymentManager->driver($provider)->validateWebhookSignature($rawPayload, $sig ?? '')) {
            Log::warning("Invalid {$provider} webhook signature");
            return response()->json(['message' => 'Invalid signature.'], 401);
        }

        $payload = $request->all();

        if ($provider === 'monnify') {
            $event = mb_strtoupper($payload['eventType'] ?? '');
        } else {
            $event = $payload['event'] ?? $payload['data']['event'] ?? '';
        }

        if (
            str_contains($event, 'charge.success') || str_contains($event, 'transfer.success')
            || str_contains($event, 'SUCCESSFUL_TRANSACTION') || str_contains($event, 'SUCCESSFUL_DISBURSEMENT')
        ) {
            $this->processEvent($payload, $provider, $event);
        }

        return response()->json(['message' => 'ok']);
    }

    private function processEvent(array $payload, string $provider, string $event): void
    {
        $parsed = $this->paymentManager->driver($provider)->parseDepositWebhook($payload);

        if ($parsed['status'] !== 'success') return;

        if (Transaction::where('provider_reference', $parsed['reference'])->exists()) {
            Log::info("Duplicate webhook ignored: {$parsed['reference']}");
            return;
        }

        if ($provider === 'monnify') {
            $isCharge = str_contains($event, 'TRANSACTION');
            $isTransfer = str_contains($event, 'DISBURSEMENT');
        } else {
            $isCharge = str_contains($event, 'charge');
            $isTransfer = str_contains($event, 'transfer');
        }

        if ($isCharge) {
            $va = VirtualAccount::where('account_number', $parsed['account_number'])->first();
            if (!$va) { Log::error("No VA found for account {$parsed['account_number']}"); return; }

            $this->walletService->processDeposit($va->user, $parsed['amount_kobo'], $parsed['reference'], $provider);
        } elseif ($isTransfer) {
            $tx = Transaction::where('provider_reference', $parsed['reference'])
                ->where('type', 'withdrawal')
                ->where('status', 'pending')
                ->first();

            if ($tx) $this->walletService->confirmWithdrawal($tx);
        }
    }
}