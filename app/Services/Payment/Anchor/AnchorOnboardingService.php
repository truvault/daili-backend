<?php

namespace App\Services\Payment\Anchor;

use App\Models\User;
use App\Models\VirtualAccount;
use App\Services\NotifierService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AnchorOnboardingService
{
    public function __construct(private readonly AnchorProvider $provider) {}

    public function ensureCustomer(User $user): string
    {
        if ($user->hasAnchorCustomer()) {
            return (string) $user->anchor_customer_id;
        }

        if (! $user->kycProfileComplete()) {
            throw new \DomainException(
                'Complete your BVN, date of birth, gender and address before continuing.',
                422
            );
        }

        $customer = $this->provider->createCustomer($this->customerPayload($user));

        $user->forceFill([
            'anchor_customer_id' => $customer['id'],
            'kyc_provider' => 'anchor',
            'kyc_level' => $user->kyc_level ?: 'TIER_0',
        ])->save();

        return $customer['id'];
    }

    public function submitIndividualKyc(User $user, array $data): array
    {
        $user->forceFill([
            'bvn' => (string) $data['bvn'],
            'date_of_birth' => $data['date_of_birth'],
            'gender' => $data['gender'],
            'address_line_1' => $data['address_line_1'],
            'address_line_2' => $data['address_line_2'] ?? null,
            'city' => $data['city'],
            'state' => $data['state'],
            'postal_code' => $data['postal_code'] ?? null,
            'country' => $data['country'] ?? 'NG',
        ])->save();

        $customerId = $this->ensureCustomer($user);

        $result = $this->provider->submitIndividualKyc($customerId, [
            'level' => 'TIER_2',
            'bvn' => $data['bvn'],
            'date_of_birth' => $data['date_of_birth'],
            'gender' => $data['gender'],
            'document_type' => $data['document_type'] ?? null,
            'document_number' => $data['document_number'] ?? null,
            'document_expiry' => $data['document_expiry'] ?? null,
        ]);

        $user->forceFill([
            'bvn' => (string) $data['bvn'],
            'kyc_status' => 'pending',
            'kyc_provider' => 'anchor',
            'kyc_level' => 'TIER_2',
            'kyc_submitted_at' => now(),
            'kyc_rejection_reason' => null,
        ])->save();

        return $result;
    }

    public function syncKycStatus(User $user): string
    {
        if (! $user->hasAnchorCustomer()) {
            return (string) $user->kyc_status;
        }

        $customer = $this->provider->getCustomer((string) $user->anchor_customer_id);
        $verification = $customer['verification'] ?? [];
        $status = AnchorStatus::normalize($verification['status'] ?? null);

        if ($status === AnchorStatus::SUCCESS) {
            $user->forceFill([
                'kyc_status' => 'verified',
                'kyc_verified_at' => now(),
                'kyc_rejection_reason' => null,
            ])->save();

            try {
                $this->ensureDepositAccount($user);
            } catch (\Throwable $e) {
                Log::warning('Could not auto-provision Anchor deposit account after KYC sync', [
                    'user_id' => $user->id,
                    'error' => $e->getMessage(),
                ]);
            }
        } elseif ($status === AnchorStatus::FAILED) {
            $user->forceFill([
                'kyc_status' => 'rejected',
                'kyc_rejection_reason' => (string) (
                    $verification['reason']
                    ?? $verification['message']
                    ?? 'Identity verification was not approved.'
                ),
            ])->save();
        } else {
            $user->forceFill(['kyc_status' => 'pending'])->save();
        }

        $this->notifyKycResult($user);

        return (string) $user->kyc_status;
    }

    public function ensureDepositAccount(User $user): VirtualAccount
    {
        $existing = $user->virtualAccount;

        if ($existing && $existing->provider === 'anchor' && $existing->is_active && $existing->account_number) {
            if (! self::isLocalDevAccount($existing)) {
                return $existing;
            }

            if (! config('kyc.enforce')) {
                return $existing;
            }
        }

        if (! config('kyc.enforce')) {
            return DB::transaction(function () use ($user) {
                VirtualAccount::where('user_id', $user->id)
                    ->where('is_active', true)
                    ->update(['is_active' => false]);

                return VirtualAccount::updateOrCreate(
                    [
                        'user_id' => $user->id,
                        'provider_account_id' => 'local-dev-'.$user->id,
                    ],
                    [
                        'provider' => 'anchor',
                        'account_number' => '0000000000',
                        'account_name' => $user->full_name,
                        'bank_name' => 'Daili Bank',
                        'bank_code' => '000',
                        'provider_status' => 'ACTIVE',
                        'is_active' => true,
                        'metadata' => ['local_kyc_bypass' => true],
                    ]
                );
            });
        }

        if ($user->kyc_status !== 'verified') {
            throw new \DomainException('Identity verification is required before an account can be created.', 403);
        }

        $customerId = $this->ensureCustomer($user);

        $account = $this->provider->createVirtualAccount([
            'anchor_customer_id' => $customerId,
            'full_name' => $user->full_name,
            'email' => $user->email,
            'phone' => $user->phone,
        ]);

        return DB::transaction(function () use ($user, $account, $customerId) {
            VirtualAccount::where('user_id', $user->id)
                ->where('is_active', true)
                ->update(['is_active' => false]);

            return VirtualAccount::create([
                'user_id' => $user->id,
                'provider' => 'anchor',
                'account_number' => $account['account_number'],
                'account_name' => $user->full_name,
                'bank_name' => $account['bank_name'],
                'bank_code' => $account['bank_code'] ?? null,
                'provider_reference' => $account['provider_reference'] ?? null,
                'provider_account_id' => $account['provider_account_id'] ?? $account['provider_reference'] ?? null,
                'provider_customer_id' => $customerId,
                'provider_bank_id' => $account['provider_bank_id'] ?? null,
                'provider_status' => $account['provider_status'] ?? 'PENDING',
                'metadata' => $account,
                'is_active' => true,
            ]);
        });
    }

    public static function isLocalDevAccount(?VirtualAccount $account): bool
    {
        if (! $account) {
            return false;
        }

        return str_starts_with((string) $account->provider_account_id, 'local-dev-')
            || ! empty($account->metadata['local_kyc_bypass']);
    }

    public function markVerifiedFromWebhook(User $user, array $verification = [], ?string $eventType = null): void
    {
        $eventType = strtolower((string) $eventType);
        $status = AnchorStatus::normalize($verification['status'] ?? null);

        if (str_contains($eventType, 'approved')) {
            $status = AnchorStatus::SUCCESS;
        } elseif (str_contains($eventType, 'rejected') || str_contains($eventType, 'error')) {
            $status = AnchorStatus::FAILED;
        } elseif (str_contains($eventType, 'review')
            || str_contains($eventType, 'reenter')
            || str_contains($eventType, 'awaitingdocument')) {
            $status = AnchorStatus::PENDING;
        }

        if ($status === AnchorStatus::SUCCESS) {
            $user->forceFill([
                'kyc_status' => 'verified',
                'kyc_verified_at' => now(),
                'kyc_rejection_reason' => null,
            ])->save();

            $this->notifyKycResult($user);

            return;
        }

        if ($status === AnchorStatus::FAILED) {
            $user->forceFill([
                'kyc_status' => 'rejected',
                'kyc_rejection_reason' => (string) (
                    $verification['reason']
                    ?? $verification['message']
                    ?? 'Identity verification was not approved.'
                ),
            ])->save();

            $this->notifyKycResult($user);

            return;
        }

        $user->forceFill(['kyc_status' => 'pending'])->save();
    }

    private function notifyKycResult(User $user): void
    {
        if (! in_array($user->kyc_status, ['verified', 'rejected'], true)) {
            return;
        }

        $verified = $user->kyc_status === 'verified';

        try {
            app(NotifierService::class)->notifyOnce(
                $user,
                $verified ? 'kyc_verified' : 'kyc_rejected',
                $verified ? 'Identity verified' : 'Verification needs attention',
                $verified
                    ? 'Your identity has been verified. You can now fund your wallet and use all account features.'
                    : (string) ($user->kyc_rejection_reason ?: 'Your identity verification was not successful. Please review your details and try again.'),
                ['status' => $user->kyc_status],
            );
        } catch (\Throwable $e) {
            Log::warning('Could not send KYC result notification', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private function customerPayload(User $user): array
    {
        return [
            'full_name' => (string) $user->full_name,
            'email' => (string) $user->email,
            'phone' => (string) $user->phone,
            'address_line_1' => (string) $user->address_line_1,
            'address_line_2' => (string) ($user->address_line_2 ?? ''),
            'city' => (string) $user->city,
            'state' => (string) $user->state,
            'postal_code' => (string) ($user->postal_code ?? ''),
            'country' => (string) ($user->country ?? 'NG'),
            'bvn' => (string) ($user->bvn ?? ''),
            'date_of_birth' => $user->date_of_birth?->format('Y-m-d'),
            'gender' => (string) ($user->gender ?? ''),
        ];
    }
}
