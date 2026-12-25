<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\User;
use App\Models\VirtualAccount;
use App\Models\WebhookEvent;
use App\Services\Payment\Anchor\AnchorOnboardingService;
use App\Services\Payment\PaymentManager;
use App\Services\VtuService;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class WebhookController extends Controller
{
    public function __construct(
        private readonly WalletService $walletService,
        private readonly PaymentManager $paymentManager,
        private readonly AnchorOnboardingService $onboarding,
        private readonly VtuService $vtu,
    ) {}

    public function anchor(Request $request): JsonResponse
    {
        $rawPayload = $request->getContent();
        $signature = (string) $request->header('x-anchor-signature', '');

        if (! $this->paymentManager->driver('anchor')->validateWebhookSignature($rawPayload, $signature)) {
            Log::warning('Invalid Anchor webhook signature', ['ip' => $request->ip()]);

            return response()->json(['message' => 'Invalid signature.'], 401);
        }

        $payload = $request->json()->all() ?: $request->all();
        $eventData = is_array($payload['data'] ?? null) ? $payload['data'] : $payload;
        $eventType = strtolower((string) (
            $eventData['type']
            ?? $payload['event']
            ?? $payload['type']
            ?? $payload['eventType']
            ?? ''
        ));
        $eventId = (string) (
            $eventData['id']
            ?? $payload['eventId']
            ?? $payload['id']
            ?? hash('sha256', $rawPayload)
        );

        $event = WebhookEvent::firstOrCreate(
            ['provider' => 'anchor', 'event_id' => $eventId],
            ['event_type' => $eventType, 'payload' => $payload, 'status' => 'received']
        );

        if ($event->status === 'processed') {
            return response()->json(['message' => 'ok']);
        }

        try {
            $this->dispatch($eventType, $payload);
            $event->markProcessed();
        } catch (\Throwable $e) {
            $event->markFailed($e->getMessage());
            Log::error('Anchor webhook processing failed', [
                'event' => $eventType,
                'event_id' => $eventId,
                'error' => $e->getMessage(),
            ]);

            return response()->json(['message' => 'Webhook processing failed.'], 500);
        }

        return response()->json(['message' => 'ok']);
    }

    private function dispatch(string $eventType, array $payload): void
    {
        $type = strtolower($eventType);
        $data = is_array($payload['data'] ?? null) ? $payload['data'] : $payload;
        $attributes = is_array($data['attributes'] ?? null) ? $data['attributes'] : [];

        if ($type === '') {
            throw new \InvalidArgumentException('Anchor webhook event type is missing.');
        }

        if (str_starts_with($type, 'customer.identification.')
            || str_contains($type, 'verification')
            || str_contains($type, 'kyc')) {
            $this->handleVerification($data, $attributes, $type);
        }

        if (in_array($type, [
            'nip.inbound.received',
            'nip.inbound.completed',
            'nip.incomingtransfer.received',
            'payin.received',
            'payment.received',
            'payment.settled',
        ], true)) {
            $this->handleInbound($data, $attributes, $type);

            return;
        }

        if (str_starts_with($type, 'book.transfer.') || str_starts_with($type, 'nip.transfer.')) {
            $this->handleTransfer($data, $attributes, $type);

            return;
        }

        if (str_starts_with($type, 'bills.') || str_starts_with($type, 'bill.')) {
            $this->handleBill($data, $attributes, $type);

            return;
        }

        if (str_starts_with($type, 'account.')
            || in_array($type, [
                'accountnumber.created',
                'virtualnuban.created',
            ], true)) {
            $this->handleAccount($data, $attributes, $type);
        }
    }

    private function handleInbound(array $data, array $attributes, string $eventType): void
    {
        $resourceId = $this->relationshipId($data, [
            'inboundTransfer',
            'payIn',
            'payment',
            'deposit',
        ]);

        if ($resourceId === '') {
            $resourceId = (string) (
                $attributes['inboundTransferId']
                ?? $attributes['payInId']
                ?? $attributes['paymentId']
                ?? ''
            );
        }

        if ($resourceId === '') {
            Log::warning('Anchor inbound event has no payment resource id', ['event' => $eventType]);

            return;
        }

        $isPayin = str_starts_with($eventType, 'payin.') || str_starts_with($eventType, 'payment.');
        $driver = $this->paymentManager->driver('anchor');
        $inbound = $isPayin
            ? $driver->fetchPayin($resourceId)
            : $driver->fetchInboundTransfer($resourceId);

        if ($inbound['status'] !== 'success') {
            Log::info('Inbound payment not settled yet', [
                'inbound' => $resourceId,
                'status' => $inbound['status'],
                'event' => $eventType,
            ]);

            return;
        }

        $va = VirtualAccount::where('provider', 'anchor')
            ->where('account_number', $inbound['account_number'])
            ->where('is_active', true)
            ->first();

        if (! $va) {
            Log::error('No active Anchor account for inbound transfer', [
                'inbound' => $resourceId,
                'account_number' => $inbound['account_number'],
                'event' => $eventType,
            ]);

            return;
        }

        $reference = $inbound['reference'] ?: $inbound['id'];

        $this->walletService->processDeposit($va->user, $inbound['amount_kobo'], $reference, 'anchor');
    }

    private function handleTransfer(array $data, array $attributes, string $eventType): void
    {
        $transferId = $this->relationshipId($data, [
            'transfer',
            'bookTransfer',
            'nipTransfer',
        ]);

        if ($transferId === '' && ($data['type'] ?? '') === 'Transfer') {
            $transferId = (string) ($data['id'] ?? '');
        }

        $reference = (string) ($attributes['reference'] ?? $attributes['transferReference'] ?? '');

        if ($transferId === '' && $reference === '') {
            Log::warning('Anchor transfer event has no transfer identifier', ['event' => $eventType]);

            return;
        }

        $tx = Transaction::whereIn('type', ['withdrawal', 'transfer'])
            ->where(function ($query) use ($transferId, $reference) {
                if ($transferId !== '') {
                    $query->where('provider_reference', $transferId);
                }
                if ($reference !== '') {
                    $query->orWhere('reference', $reference);
                }
            })
            ->latest()
            ->first();

        if (! $tx) {
            Log::info('No transaction matched Anchor transfer event', [
                'transfer_id' => $transferId,
                'reference' => $reference,
                'event' => $eventType,
            ]);

            return;
        }

        $isBookTransfer = str_starts_with($eventType, 'book.transfer.');

        if ($isBookTransfer && $tx->type === 'transfer') {
            if (str_contains($eventType, 'initiated')) {
                if ($transferId !== '' && empty($tx->provider_reference)) {
                    \Illuminate\Support\Facades\DB::table('transactions')
                        ->where('id', $tx->id)
                        ->update(['provider_reference' => $transferId]);
                }

                return;
            }

            if (str_contains($eventType, 'successful')) {
                $this->walletService->confirmP2pTransfer(
                    $tx,
                    $transferId !== '' ? $transferId : null
                );

                return;
            }

            if (str_contains($eventType, 'failed') || str_contains($eventType, 'reversed')) {
                $this->walletService->failP2pTransfer(
                    $tx,
                    (string) ($attributes['reason'] ?? $eventType)
                );
            }

            return;
        }

        if ($tx->type !== 'withdrawal') {
            Log::info('Anchor transfer event did not match a withdrawal', [
                'transaction_id' => $tx->id,
                'event' => $eventType,
            ]);

            return;
        }

        if (str_contains($eventType, 'failed') || str_contains($eventType, 'reversed')) {
            $this->walletService->failWithdrawal(
                $tx,
                (string) ($attributes['reason'] ?? $eventType)
            );

            return;
        }

        if (str_contains($eventType, 'successful')) {
            $this->walletService->confirmWithdrawal($tx);
        }
    }

    private function handleBill(array $data, array $attributes, string $eventType): void
    {
        $billId = $this->relationshipId($data, ['bill']);
        $reference = (string) ($attributes['reference'] ?? '');

        if ($billId === '' && ($data['type'] ?? '') === 'BillPayment') {
            $billId = (string) ($data['id'] ?? '');
        }

        if ($billId === '' && $reference === '') {
            Log::warning('Anchor bill event has no bill identifier', ['event' => $eventType]);

            return;
        }

        $tx = Transaction::where('type', 'vtu')
            ->where(function ($query) use ($billId, $reference) {
                if ($billId !== '') {
                    $query->where('provider_reference', $billId);
                }
                if ($reference !== '') {
                    $query->orWhere('reference', $reference);
                }
            })
            ->latest()
            ->first();

        if (! $tx) {
            Log::info('No transaction matched Anchor bill event', [
                'bill_id' => $billId,
                'reference' => $reference,
                'event' => $eventType,
            ]);

            return;
        }

        if (str_contains($eventType, 'successful') || str_contains($eventType, 'completed')) {
            $this->vtu->markCompleted($tx, array_merge($attributes, [
                'provider_reference' => $billId !== '' ? $billId : null,
            ]));

            return;
        }

        if (str_contains($eventType, 'failed') || str_contains($eventType, 'reversed')) {
            $this->vtu->markFailed(
                $tx,
                (string) ($attributes['reason'] ?? $attributes['message'] ?? $eventType),
            );

            return;
        }

        if (str_contains($eventType, 'initiated')) {
            $this->vtu->markInitiated($tx, [
                'provider_reference' => $billId !== '' ? $billId : null,
                'raw_status' => (string) ($attributes['status'] ?? 'PENDING'),
            ]);
        }
    }

    private function handleVerification(array $data, array $attributes, string $eventType): void
    {
        $customerId = $this->relationshipId($data, ['customer']);

        if ($customerId === '') {
            $customerId = (string) (
                $attributes['customerId']
                ?? (($data['type'] ?? '') === 'Customer' ? ($data['id'] ?? '') : '')
            );
        }

        if ($customerId === '') {
            Log::warning('Anchor verification event has no customer id', ['event' => $eventType]);

            return;
        }

        $user = User::where('anchor_customer_id', $customerId)->first();

        if (! $user) {
            Log::warning('Anchor verification event for unknown customer', ['customer_id' => $customerId]);

            return;
        }

        $verification = is_array($attributes['verification'] ?? null)
            ? $attributes['verification']
            : $attributes;

        $this->onboarding->markVerifiedFromWebhook($user, $verification, $eventType);
        $user->refresh();

        if ($user->kyc_status === 'verified') {
            try {
                $this->onboarding->ensureDepositAccount($user);
            } catch (\Throwable $e) {
                Log::warning('Could not auto-provision Anchor deposit account after KYC approval', [
                    'user_id' => $user->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }

    private function handleAccount(array $data, array $attributes, string $eventType): void
    {
        $accountId = $this->relationshipId($data, ['account']);

        if ($accountId === '') {
            $accountId = (string) (
                $attributes['accountId']
                ?? (($data['type'] ?? '') === 'DepositAccount' ? ($data['id'] ?? '') : '')
            );
        }

        if ($accountId === '') {
            Log::warning('Anchor account event has no account id', ['event' => $eventType]);

            return;
        }

        $va = VirtualAccount::where('provider', 'anchor')
            ->where(function ($query) use ($accountId) {
                $query->where('provider_account_id', $accountId)
                    ->orWhere('provider_reference', $accountId);
            })
            ->first();

        if (! $va) {
            Log::warning('Anchor account event for unknown account', ['account_id' => $accountId]);

            return;
        }

        $updates = [
            'metadata' => array_merge($va->metadata ?? [], [
                'last_account_event' => $eventType,
                'last_account_event_data' => $attributes,
            ]),
        ];

        if (str_contains($eventType, 'accountnumber') || str_contains($eventType, 'virtualnuban')) {
            $updates['account_number'] = (string) ($attributes['accountNumber'] ?? $va->account_number);
            $updates['account_name'] = (string) ($attributes['accountName'] ?? $va->account_name);
            $updates['bank_name'] = (string) ($attributes['bank']['name'] ?? $va->bank_name);
            $updates['bank_code'] = (string) (
                $attributes['bank']['nipCode']
                ?? $attributes['bank']['bankCode']
                ?? $va->bank_code
            );
            $updates['provider_status'] = (string) ($attributes['status'] ?? $va->provider_status);
        }

        if ($eventType === 'account.opened') {
            $updates['provider_status'] = 'ACTIVE';
            $updates['is_active'] = true;
        }

        if ($eventType === 'account.creation.failed') {
            $updates['provider_status'] = 'FAILED';
            $updates['is_active'] = false;
        }

        $va->update($updates);
    }

    private function relationshipId(array $data, array $names): string
    {
        foreach ($names as $name) {
            $id = $data['relationships'][$name]['data']['id'] ?? null;

            if (is_string($id) && $id !== '') {
                return $id;
            }
        }

        return '';
    }
}
