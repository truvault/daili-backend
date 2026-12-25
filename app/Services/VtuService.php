<?php

namespace App\Services;

use App\Models\LedgerEntry;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Wallet;
use App\Services\Payment\Anchor\AnchorOnboardingService;
use App\Services\Payment\Anchor\AnchorProvider;
use App\Services\Tenancy\TenantContext;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class VtuService
{
    public const CATEGORIES = ['airtime', 'data', 'electricity', 'cable'];
    public const METER_CATEGORIES = ['electricity', 'cable'];

    public function __construct(
        private readonly AnchorProvider $anchor,
        private readonly AnchorOnboardingService $onboarding,
        private readonly TenantContext $tenant,
    ) {}

    /**
     * @return list<array{id: string, name: string, slug: string, category: string}>
     */
    public function billers(string $category): array
    {
        $this->assertCategory($category);

        return Cache::remember(
            "vtu:billers:{$category}",
            now()->addHour(),
            fn () => $this->anchor->getBillers($this->anchorCategory($category)),
        );
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function products(string $billerId): array
    {
        return Cache::remember(
            "vtu:products:{$billerId}",
            now()->addHour(),
            fn () => $this->anchor->getBillerProducts($billerId),
        );
    }

    public function validateCustomer(string $category, string $billerId, string $productSlug, string $customerReference): array
    {
        $this->assertCategory($category);

        if (! in_array($category, self::METER_CATEGORIES, true)) {
            throw new \DomainException('Customer validation is only available for electricity and cable.');
        }

        $biller = collect($this->billers($category))->firstWhere('id', $billerId);

        if (! $biller) {
            throw new \DomainException('Choose a valid provider.');
        }

        $product = collect($this->products($biller['id']))->firstWhere('slug', $productSlug);

        if (! $product) {
            throw new \DomainException('Choose a valid plan.');
        }

        $reference = $this->normaliseCustomerReference($customerReference);

        try {
            return $this->anchor->validateBillCustomer($productSlug, $reference);
        } catch (\Throwable $e) {
            throw new \DomainException('We could not validate this customer reference.', 422);
        }
    }

    public function purchase(User $user, array $data): Transaction
    {
        $category = (string) ($data['category'] ?? '');
        $this->assertCategory($category);

        $biller = collect($this->billers($category))
            ->firstWhere('id', (string) ($data['biller_id'] ?? ''));

        if (! $biller) {
            throw new \DomainException('Choose a valid provider.');
        }

        $products = $this->products($biller['id']);
        $phone = $this->normalisePhone((string) ($data['phone_number'] ?? ''));
        $customerReference = in_array($category, self::METER_CATEGORIES, true)
            ? $this->normaliseCustomerReference((string) ($data['customer_reference'] ?? ''))
            : '';
        $product = null;
        $costKobo = 0;

        if ($category === 'data' || $category === 'cable') {
            $product = collect($products)->firstWhere('slug', (string) ($data['product_slug'] ?? ''));

            if (! $product) {
                throw new \DomainException($category === 'cable'
                    ? 'Choose a valid cable package.'
                    : 'Choose a valid data plan.');
            }

            $costKobo = (int) ($product['min_kobo'] ?? 0);
        } elseif ($category === 'electricity') {
            $product = collect($products)->firstWhere('slug', (string) ($data['product_slug'] ?? ''));

            if (! $product) {
                throw new \DomainException('Choose a valid electricity meter type.');
            }

            $amountKobo = (int) ($data['amount_kobo'] ?? 0);

            if (strtolower((string) ($product['price_type'] ?? '')) === 'fixed' && (int) ($product['min_kobo'] ?? 0) > 0) {
                $costKobo = (int) $product['min_kobo'];
            } else {
                if ($amountKobo <= 0) {
                    throw new \DomainException('Enter an amount greater than zero.');
                }

                $min = (int) ($product['min_kobo'] ?? 0);
                $max = (int) ($product['max_kobo'] ?? 0);

                if ($min > 0 && $amountKobo < $min) {
                    throw new \DomainException(sprintf('Amount must be at least ₦%s.', number_format($min / 100, 0)));
                }

                if ($max > 0 && $amountKobo > $max) {
                    throw new \DomainException(sprintf('Amount must not exceed ₦%s.', number_format($max / 100, 0)));
                }

                $costKobo = $amountKobo;
            }
        } else {
            $amountKobo = (int) ($data['amount_kobo'] ?? 0);

            if ($amountKobo <= 0) {
                throw new \DomainException('Enter an amount greater than zero.');
            }

            $range = collect($products)->first(fn (array $p) => $p['price_type'] === 'Range'
                && $amountKobo >= (int) $p['min_kobo']
                && $amountKobo <= (int) $p['max_kobo']);

            if (! $range) {
                $anyRange = collect($products)->firstWhere('price_type', 'Range');

                if ($anyRange) {
                    throw new \DomainException(sprintf(
                        'Amount must be between ₦%s and ₦%s.',
                        number_format($anyRange['min_kobo'] / 100, 0),
                        number_format($anyRange['max_kobo'] / 100, 0),
                    ));
                }

                throw new \DomainException('Airtime is not available for this provider right now.');
            }

            $costKobo = $amountKobo;
        }

        if ($costKobo <= 0) {
            throw new \DomainException('This product is not available right now.');
        }

        $sellingKobo = (int) ($data['selling_price_kobo'] ?? $costKobo);

        if ($sellingKobo <= 0) {
            throw new \DomainException('Selling price must be greater than zero.');
        }

        $idempotencyKey = trim((string) ($data['idempotency_key'] ?? ''));

        if ($idempotencyKey !== '') {
            $existing = Transaction::where('user_id', $user->id)
                ->where('idempotency_key', 'vtu:'.$idempotencyKey)
                ->first();

            if ($existing) {
                return $existing;
            }
        }

        if (config('kyc.enforce') && $user->kyc_status !== 'verified') {
            throw new \DomainException('KYC verification is required to pay bills.', 403);
        }

        if (empty($data['pin']) || ! $user->verifyPin((string) $data['pin'])) {
            throw new \DomainException('Enter your correct 6-digit PIN.', 422);
        }

        $account = $this->onboarding->ensureDepositAccount($user);

        if (empty($account->provider_account_id) || AnchorOnboardingService::isLocalDevAccount($account)) {
            throw new \DomainException('Your payment account is not ready yet. Please complete verification or try again shortly.');
        }

        $scope = $this->tenant->hasTenant() ? $this->tenant->scope() : null;

        $metadata = [
            'category' => $category,
            'biller_id' => $biller['id'],
            'provider_slug' => $biller['slug'],
            'provider_name' => $biller['name'],
            'product_slug' => $product['slug'] ?? null,
            'product_name' => $product['name'] ?? 'Airtime',
            'phone_number' => $phone,
            'customer_reference' => $customerReference !== '' ? $customerReference : null,
            'customer_name' => $data['customer_name'] ?? null,
            'customer_address' => $data['customer_address'] ?? null,
            'meter_type' => $data['meter_type'] ?? null,
            'subscription_type' => $data['subscription_type'] ?? null,
            'buyer_name' => $data['buyer_name'] ?? null,
            'cost_kobo' => $costKobo,
            'selling_price_kobo' => $sellingKobo,
            'provider_account_id' => $account->provider_account_id,
            'business_id' => $scope?->businessId,
            'location_id' => $scope?->locationId,
            'recorded_by_user_id' => $user->id,
        ];

        $tx = DB::transaction(function () use ($user, $category, $biller, $phone, $customerReference, $costKobo, $metadata, $idempotencyKey) {
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->first();

            if (! $wallet) {
                $wallet = Wallet::create([
                    'user_id' => $user->id,
                    'total_balance_kobo' => 0,
                    'saved_amount_kobo' => 0,
                ]);
            }

            if ($wallet->available_balance_kobo < $costKobo) {
                throw new \DomainException('Insufficient available balance.');
            }

            $wallet->decrement('total_balance_kobo', $costKobo);

            $reference = Transaction::generateReference();

            return Transaction::create([
                'user_id' => $user->id,
                'type' => 'vtu',
                'amount_kobo' => $costKobo,
                'status' => 'pending',
                'reference' => $reference,
                'provider' => 'anchor',
                'description' => $this->description($category, $biller['name'], $phone, $customerReference),
                'metadata' => $metadata,
                'idempotency_key' => $idempotencyKey !== '' ? 'vtu:'.$idempotencyKey : 'vtu:'.$reference,
            ]);
        });

        try {
            $result = $this->anchor->payBill([
                'provider_account_id' => $account->provider_account_id,
                'category' => $category,
                'phone_number' => $phone,
                'customer_reference' => $customerReference,
                'amount_kobo' => $costKobo,
                'product_slug' => $metadata['product_slug'],
                'provider' => $biller['slug'],
                'reference' => $tx->reference,
            ]);
        } catch (\Throwable $e) {
            $this->markFailed($tx, $e instanceof \Throwable ? $e->getMessage() : 'Provider request failed.');

            throw $e;
        }

        if (($result['status'] ?? null) === 'failed' || ($result['status'] ?? null) === 'reversed') {
            $this->markFailed($tx, (string) ($result['raw_status'] ?? 'Provider declined the purchase.'));

            throw new \DomainException('The provider declined this purchase. Your wallet has not been charged.');
        }

        if (($result['status'] ?? null) === 'success') {
            $this->markCompleted($tx, $result);
        } else {
            $this->markInitiated($tx, $result);
        }

        return $tx->fresh();
    }

    public function markInitiated(Transaction $tx, array $providerData): void
    {
        DB::transaction(function () use ($tx, $providerData) {
            $fresh = Transaction::where('id', $tx->id)->lockForUpdate()->first();

            if (! $fresh || $fresh->status !== 'pending') {
                return;
            }

            DB::table('transactions')->where('id', $fresh->id)->update([
                'provider_reference' => $providerData['provider_reference'] ?? $fresh->provider_reference,
                'metadata' => json_encode(array_merge($fresh->metadata ?? [], [
                    'provider_status' => $providerData['raw_status'] ?? null,
                    'commission_kobo' => (int) ($providerData['commission_kobo'] ?? 0),
                    'bill_id' => $providerData['id'] ?? null,
                ])),
            ]);
        });
    }

    public function markCompleted(Transaction $tx, ?array $providerData = null): void
    {
        DB::transaction(function () use ($tx, $providerData) {
            $fresh = Transaction::where('id', $tx->id)->lockForUpdate()->first();

            if (! $fresh || in_array($fresh->status, ['completed', 'reversed'], true)) {
                return;
            }

            // A failed transaction that already refunded must not be completed.
            if ($fresh->status === 'failed') {
                return;
            }

            $updates = [
                'status' => 'completed',
                'metadata' => json_encode(array_merge($fresh->metadata ?? [], array_filter([
                    'provider_status' => $providerData['raw_status'] ?? null,
                    'commission_kobo' => isset($providerData['commission_kobo'])
                        ? (int) $providerData['commission_kobo']
                        : null,
                    'bill_id' => $providerData['id'] ?? null,
                ], fn ($value) => $value !== null))),
            ];

            if (! empty($providerData['provider_reference'])) {
                $updates['provider_reference'] = $providerData['provider_reference'];
            }

            DB::table('transactions')->where('id', $fresh->id)->update($updates);

            $this->recordLedgerSale($fresh->fresh());
        });
    }

    public function markFailed(Transaction $tx, ?string $reason = null): void
    {
        DB::transaction(function () use ($tx, $reason) {
            $fresh = Transaction::where('id', $tx->id)->lockForUpdate()->first();

            if (! $fresh || $fresh->status !== 'pending') {
                return;
            }

            $wallet = Wallet::where('user_id', $fresh->user_id)->lockForUpdate()->first();

            if ($wallet) {
                $wallet->increment('total_balance_kobo', $fresh->amount_kobo);
            }

            DB::table('transactions')->where('id', $fresh->id)->update([
                'status' => 'failed',
                'metadata' => json_encode(array_merge($fresh->metadata ?? [], [
                    'failure_reason' => $reason,
                ])),
            ]);
        });
    }

    private function recordLedgerSale(Transaction $tx): void
    {
        if ($tx->status !== 'completed') {
            return;
        }

        $metadata = $tx->metadata ?? [];
        $businessId = $this->tenant->hasTenant()
            ? $this->tenant->businessId()
            : ($metadata['business_id'] ?? null);

        if (! $businessId) {
            return;
        }

        $locationId = $this->tenant->hasTenant()
            ? ($this->tenant->allLocations() ? null : $this->tenant->locationId())
            : ($metadata['location_id'] ?? null);

        $costKobo = (int) ($metadata['cost_kobo'] ?? $tx->amount_kobo);
        $sellingKobo = (int) ($metadata['selling_price_kobo'] ?? $costKobo);
        $provider = (string) ($metadata['provider_name'] ?? 'VTU');
        $category = (string) ($metadata['category'] ?? '');
        $product = (string) ($metadata['product_name'] ?? 'Airtime');
        $target = (string) ($metadata['customer_reference'] ?? $metadata['phone_number'] ?? '');
        $buyer = trim((string) ($metadata['buyer_name'] ?? ''));

        $label = match ($category) {
            'data' => "{$provider} {$product} for {$target}",
            'electricity' => "{$provider} electricity ({$product}) for meter {$target}",
            'cable' => "{$provider} cable ({$product}) for {$target}",
            default => "{$provider} airtime for {$target}",
        };

        if ($buyer !== '') {
            $label .= " ({$buyer})";
        }

        LedgerEntry::firstOrCreate(
            [
                'business_id' => $businessId,
                'idempotency_key' => 'vtu:'.$tx->reference,
            ],
            [
                'user_id' => $tx->user_id,
                'location_id' => $locationId,
                'recorded_by_user_id' => $metadata['recorded_by_user_id'] ?? $tx->user_id,
                'type' => 'sale',
                'entry_type' => 'sale',
                'label' => mb_substr($label, 0, 120),
                'amount_kobo' => $sellingKobo,
                'cost_kobo' => $costKobo,
                'category' => 'vtu',
                'entry_date' => now(),
                'note' => $buyer !== '' ? 'Buyer: '.$buyer : null,
            ],
        );
    }

    private function description(string $category, string $provider, string $phone, string $customerReference = ''): string
    {
        $target = $customerReference !== '' ? $customerReference : $phone;

        return match ($category) {
            'data' => "{$provider} data purchase for {$target}",
            'electricity' => "{$provider} electricity purchase for meter {$target}",
            'cable' => "{$provider} cable subscription for {$target}",
            default => "{$provider} airtime purchase for {$target}",
        };
    }

    private function normalisePhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        if (str_starts_with($digits, '234') && strlen($digits) === 13) {
            return $digits;
        }

        if (str_starts_with($digits, '0') && strlen($digits) === 11) {
            return '234'.substr($digits, 1);
        }

        if (strlen($digits) === 10) {
            return '234'.$digits;
        }

        throw new \DomainException('Enter a valid Nigerian phone number.');
    }

    private function normaliseCustomerReference(string $reference): string
    {
        $digits = preg_replace('/\D+/', '', $reference) ?? '';

        if (strlen($digits) < 5 || strlen($digits) > 20) {
            throw new \DomainException('Enter a valid meter or smart card number.');
        }

        return $digits;
    }

    private function anchorCategory(string $category): string
    {
        return $category === 'cable' ? 'television' : $category;
    }

    private function assertCategory(string $category): void
    {
        if (! in_array($category, self::CATEGORIES, true)) {
            throw new \DomainException('Unsupported VTU category.');
        }
    }
}
