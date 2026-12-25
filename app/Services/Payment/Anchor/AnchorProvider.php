<?php

namespace App\Services\Payment\Anchor;

use App\Services\Payment\PaymentProviderInterface;
use InvalidArgumentException;
use RuntimeException;

class AnchorProvider implements PaymentProviderInterface
{
    public function __construct(private readonly AnchorClient $client) {}

    public function getBanks(): array
    {
        $response = $this->client->get('/api/v1/banks');

        return collect($response['data'] ?? [])
            ->map(function (array $bank) {
                $attributes = $bank['attributes'] ?? [];

                return [
                    'name' => (string) ($attributes['name'] ?? ''),
                    'code' => (string) ($attributes['nipCode'] ?? $attributes['bankCode'] ?? ''),
                    'id' => $bank['id'] ?? null,
                ];
            })
            ->filter(fn (array $bank) => $bank['name'] !== '' && $bank['code'] !== '')
            ->unique('code')
            ->values()
            ->all();
    }

    public function resolveAccount(string $accountNumber, string $bankCode): array
    {
        $response = $this->client->get(
            "/api/v1/payments/verify-account/{$bankCode}/{$accountNumber}"
        );

        $attributes = $response['data']['attributes'] ?? [];
        $bank = $attributes['bank'] ?? [];

        $accountName = (string) ($attributes['accountName'] ?? '');

        if ($accountName === '') {
            throw new RuntimeException('Account could not be verified.');
        }

        return [
            'account_name' => $accountName,
            'account_number' => (string) ($attributes['accountNumber'] ?? $accountNumber),
            'bank_code' => (string) ($bank['nipCode'] ?? $bank['bankCode'] ?? $bankCode),
            'bank_name' => (string) ($bank['name'] ?? ''),
        ];
    }

    public function createCustomer(array $data): array
    {
        $attributes = [
            'fullName' => $this->splitName((string) ($data['full_name'] ?? '')),
            'email' => (string) ($data['email'] ?? ''),
            'phoneNumber' => (string) ($data['phone'] ?? ''),
            'address' => [
                'addressLine_1' => (string) ($data['address_line_1'] ?? ''),
                'addressLine_2' => (string) ($data['address_line_2'] ?? ''),
                'city' => (string) ($data['city'] ?? ''),
                'state' => (string) ($data['state'] ?? ''),
                'postalCode' => (string) ($data['postal_code'] ?? ''),
                'country' => (string) ($data['country'] ?? 'NG'),
            ],
        ];

        if (! empty($data['bvn']) && ! empty($data['date_of_birth']) && ! empty($data['gender'])) {
            $attributes['identificationLevel2'] = [
                'bvn' => (string) $data['bvn'],
                'dateOfBirth' => (string) $data['date_of_birth'],
                'gender' => $this->normaliseGender((string) $data['gender']),
            ];
        }

        $response = $this->client->post('/api/v1/customers', [
            'data' => [
                'type' => 'IndividualCustomer',
                'attributes' => $attributes,
            ],
        ]);

        $customer = $response['data'] ?? [];

        if (empty($customer['id'])) {
            throw new RuntimeException('Anchor customer creation did not return a customer id.');
        }

        return [
            'id' => (string) $customer['id'],
            'type' => (string) ($customer['type'] ?? 'IndividualCustomer'),
            'verification' => $customer['attributes']['verification'] ?? null,
            'raw' => $customer,
        ];
    }

    public function getCustomer(string $customerId): array
    {
        $response = $this->client->get("/api/v1/customers/{$customerId}");
        $customer = $response['data'] ?? [];

        return [
            'id' => (string) ($customer['id'] ?? $customerId),
            'verification' => $customer['attributes']['verification'] ?? [],
            'raw' => $customer,
        ];
    }

    public function submitIndividualKyc(string $customerId, array $data): array
    {
        $level = (string) ($data['level'] ?? 'TIER_2');

        $attributes = [
            'level' => $level,
            'level2' => [
                'bvn' => (string) ($data['bvn'] ?? ''),
                'dateOfBirth' => (string) ($data['date_of_birth'] ?? ''),
                'gender' => $this->normaliseGender((string) ($data['gender'] ?? '')),
            ],
        ];

        if (! empty($data['document_type']) && ! empty($data['document_number'])) {
            $attributes['level3'] = [
                'idType' => (string) $data['document_type'],
                'idNumber' => (string) $data['document_number'],
                'expiryDate' => (string) ($data['document_expiry'] ?? ''),
            ];
        }

        $response = $this->client->post(
            "/api/v1/customers/{$customerId}/verification/individual",
            [
                'data' => [
                    'type' => 'Verification',
                    'attributes' => $attributes,
                ],
            ]
        );

        return [
            'status' => 'pending',
            'message' => (string) ($response['data']['attributes']['message'] ?? 'KYC submitted.'),
            'events' => $response['data']['attributes']['events'] ?? [],
        ];
    }

    public function createVirtualAccount(array $userData): array
    {
        $customerId = (string) ($userData['anchor_customer_id'] ?? '');

        if ($customerId === '') {
            throw new InvalidArgumentException('An Anchor customer id is required to create a deposit account.');
        }

        $response = $this->client->post('/api/v1/accounts', [
            'data' => [
                'type' => 'DepositAccount',
                'attributes' => [
                    'productName' => (string) config('services.anchor.deposit_product', 'SAVINGS'),
                ],
                'relationships' => [
                    'customer' => [
                        'data' => [
                            'id' => $customerId,
                            'type' => 'IndividualCustomer',
                        ],
                    ],
                ],
            ],
        ]);

        $account = $response['data'] ?? [];
        $accountId = (string) ($account['id'] ?? '');

        if ($accountId === '') {
            throw new RuntimeException('Anchor deposit account creation did not return an account id.');
        }

        $accountNumber = $this->waitForAccountNumber($accountId);
        $accountAttributes = $account['attributes'] ?? [];
        $bank = $accountNumber['bank'] ?? ($accountAttributes['bank'] ?? []);

        return [
            'account_number' => $accountNumber['account_number'],
            'account_name' => $accountNumber['account_name']
                ?: (string) ($accountAttributes['accountName'] ?? $userData['full_name'] ?? ''),
            'bank_name' => (string) ($accountNumber['bank_name'] ?? $bank['name'] ?? ''),
            'bank_code' => (string) ($accountNumber['bank_code'] ?? $bank['nipCode'] ?? $bank['bankCode'] ?? ''),
            'provider_reference' => $accountId,
            'provider_account_id' => $accountId,
            'provider_customer_id' => $customerId,
            'provider_bank_id' => $accountNumber['bank_id'] ?? null,
            'provider_status' => (string) ($accountAttributes['status'] ?? 'PENDING'),
        ];
    }

    public function getAccountNumber(string $accountId): ?array
    {
        $response = $this->client->get('/api/v1/account-numbers', ['AccountId' => $accountId]);
        $numbers = $response['data'] ?? [];

        $primary = collect($numbers)->first(
            fn (array $item) => (bool) ($item['attributes']['isDefault'] ?? false)
        ) ?? ($numbers[0] ?? null);

        if ($primary) {
            return $this->normaliseAccountNumber($primary);
        }

        $account = $this->client->get("/api/v1/accounts/{$accountId}", ['include' => 'AccountNumber']);
        $included = $account['included'] ?? [];

        $accountNumber = collect($included)->first(
            fn (array $item) => ($item['type'] ?? '') === 'AccountNumber'
        );

        return $accountNumber ? $this->normaliseAccountNumber($accountNumber) : null;
    }

    public function getBalance(string $accountId): array
    {
        $response = $this->client->get("/api/v1/accounts/balance/{$accountId}");
        $attributes = $response['data']['attributes'] ?? [];

        return [
            'available_balance_kobo' => $this->nairaToKobo($attributes['availableBalance'] ?? 0),
            'ledger_balance_kobo' => $this->nairaToKobo($attributes['ledgerBalance'] ?? 0),
            'raw' => $attributes,
        ];
    }

    public function createCounterparty(array $bankDetails): array
    {
        $response = $this->client->post('/api/v1/counterparties', [
            'data' => [
                'type' => 'CounterParty',
                'attributes' => [
                    'accountName' => (string) ($bankDetails['account_name'] ?? ''),
                    'accountNumber' => (string) ($bankDetails['account_number'] ?? ''),
                    'bankCode' => (string) ($bankDetails['bank_code'] ?? ''),
                ],
            ],
        ]);

        $counterparty = $response['data'] ?? [];

        if (empty($counterparty['id'])) {
            throw new RuntimeException('Anchor counterparty creation did not return an id.');
        }

        return [
            'id' => (string) $counterparty['id'],
            'type' => (string) ($counterparty['type'] ?? 'CounterParty'),
            'raw' => $counterparty,
        ];
    }

    public function initiateTransfer(array $data): array
    {
        $sourceAccountId = (string) ($data['provider_account_id'] ?? $data['source_account_id'] ?? '');
        $reference = (string) ($data['reference'] ?? '');

        if ($sourceAccountId === '') {
            throw new InvalidArgumentException('An Anchor source deposit account id is required.');
        }

        if ($reference === '') {
            throw new InvalidArgumentException('A transfer reference is required.');
        }

        $counterpartyId = (string) ($data['counterparty_id'] ?? '');

        if ($counterpartyId === '') {
            $counterparty = $this->createCounterparty($data);
            $counterpartyId = $counterparty['id'];
        }

        $response = $this->client->post('/api/v1/transfers', [
            'data' => [
                'type' => 'NIPTransfer',
                'attributes' => [
                    'amount' => (int) ($data['amount_kobo'] ?? 0),
                    'currency' => 'NGN',
                    'reason' => mb_substr((string) ($data['description'] ?? 'DAILI withdrawal'), 0, 100),
                    'reference' => $reference,
                ],
                'relationships' => [
                    'account' => [
                        'data' => [
                            'id' => $sourceAccountId,
                            'type' => 'DepositAccount',
                        ],
                    ],
                    'counterParty' => [
                        'data' => [
                            'id' => $counterpartyId,
                            'type' => 'CounterParty',
                        ],
                    ],
                ],
            ],
        ], ['x-anchor-idempotent-key' => $reference]);

        return $this->normaliseTransfer($response, $reference);
    }

    public function initiateBookTransfer(array $data): array
    {
        $sourceAccountId = (string) ($data['source_account_id'] ?? '');
        $destinationAccountId = (string) ($data['destination_account_id'] ?? '');
        $reference = (string) ($data['reference'] ?? '');

        if ($sourceAccountId === '' || $destinationAccountId === '') {
            throw new InvalidArgumentException('Both source and destination Anchor account ids are required.');
        }

        if ($reference === '') {
            throw new InvalidArgumentException('A transfer reference is required.');
        }

        $response = $this->client->post('/api/v1/transfers', [
            'data' => [
                'type' => 'BookTransfer',
                'attributes' => [
                    'amount' => (int) ($data['amount_kobo'] ?? 0),
                    'currency' => 'NGN',
                    'reason' => mb_substr((string) ($data['description'] ?? 'DAILI transfer'), 0, 100),
                    'reference' => $reference,
                ],
                'relationships' => [
                    'account' => [
                        'data' => [
                            'id' => $sourceAccountId,
                            'type' => 'DepositAccount',
                        ],
                    ],
                    'destinationAccount' => [
                        'data' => [
                            'id' => $destinationAccountId,
                            'type' => 'DepositAccount',
                        ],
                    ],
                ],
            ],
        ], ['x-anchor-idempotent-key' => $reference]);

        return $this->normaliseTransfer($response, $reference);
    }

    public function verifyTransferById(string $transferId): array
    {
        $response = $this->client->get("/api/v1/transfers/verify/{$transferId}");

        return $this->normaliseTransfer($response);
    }

    public function verifyTransferByReference(string $reference): array
    {
        $response = $this->client->get('/api/v1/transfers/by-reference/'.rawurlencode($reference));

        return $this->normaliseTransfer($response, $reference);
    }

    public function fetchInboundTransfer(string $inboundTransferId): array
    {
        $response = $this->client->get("/api/v1/inbound-transfers/{$inboundTransferId}");
        $attributes = $response['data']['attributes'] ?? [];
        $relationships = $response['data']['relationships'] ?? [];

        return [
            'id' => (string) ($response['data']['id'] ?? $inboundTransferId),
            'status' => AnchorStatus::normalize($attributes['status'] ?? null),
            'raw_status' => (string) ($attributes['status'] ?? ''),
            'amount_kobo' => (int) ($attributes['amount'] ?? 0),
            'reference' => (string) ($attributes['reference'] ?? ''),
            'narration' => (string) ($attributes['narration'] ?? $attributes['description'] ?? ''),
            'account_number' => (string) (
                $attributes['accountNumber']
                ?? $attributes['destinationAccountNumber']
                ?? ($relationships['accountNumber']['data']['id'] ?? '')
            ),
            'raw' => $response['data'] ?? [],
        ];
    }

    public function fetchPayin(string $payinId): array
    {
        $response = $this->client->get("/pay/payin/{$payinId}");
        $attributes = $response['data']['attributes'] ?? [];
        $relationships = $response['data']['relationships'] ?? [];

        return [
            'id' => (string) ($response['data']['id'] ?? $payinId),
            'status' => AnchorStatus::normalize($attributes['status'] ?? null),
            'raw_status' => (string) ($attributes['status'] ?? ''),
            'amount_kobo' => (int) ($attributes['amount'] ?? 0),
            'reference' => (string) ($attributes['reference'] ?? ''),
            'narration' => (string) ($attributes['narration'] ?? $attributes['description'] ?? ''),
            'account_number' => (string) (
                $attributes['accountNumber']
                ?? ($relationships['reservedAccount']['data']['id'] ?? '')
            ),
            'raw' => $response['data'] ?? [],
        ];
    }

    public function getBillers(string $category): array
    {
        $response = $this->client->get('/api/v1/bills/billers', ['category' => $category]);

        return collect($response['data'] ?? [])
            ->map(function (array $biller) {
                $attributes = $biller['attributes'] ?? [];

                return [
                    'id' => (string) ($biller['id'] ?? ''),
                    'name' => (string) ($attributes['name'] ?? ''),
                    'slug' => (string) ($attributes['slug'] ?? ''),
                    'category' => (string) ($attributes['category'] ?? $category),
                ];
            })
            ->filter(fn (array $biller) => $biller['id'] !== '' && $biller['name'] !== '')
            ->values()
            ->all();
    }

    public function getBillerProducts(string $billerId): array
    {
        $response = $this->client->get('/api/v1/bills/billers/'.rawurlencode($billerId).'/products');

        return collect($response['data'] ?? [])
            ->map(function (array $product) {
                $attributes = $product['attributes'] ?? [];
                $price = $attributes['price'] ?? [];

                return [
                    'id' => (string) ($product['id'] ?? ''),
                    'type' => (string) ($product['type'] ?? ''),
                    'name' => (string) ($attributes['name'] ?? ''),
                    'slug' => (string) ($attributes['slug'] ?? ''),
                    'price_type' => (string) ($price['type'] ?? 'Fixed'),
                    'min_kobo' => (int) ($price['minimumAmount'] ?? 0),
                    'max_kobo' => (int) ($price['maximumAmount'] ?? $price['minimumAmount'] ?? 0),
                    'currency' => (string) ($price['currency'] ?? 'NGN'),
                ];
            })
            ->filter(fn (array $product) => $product['id'] !== '' && $product['slug'] !== '')
            ->values()
            ->all();
    }

    public function payBill(array $data): array
    {
        $sourceAccountId = (string) ($data['provider_account_id'] ?? $data['source_account_id'] ?? '');
        $reference = (string) ($data['reference'] ?? '');
        $category = (string) ($data['category'] ?? 'airtime');
        $phoneNumber = (string) ($data['phone_number'] ?? '');
        $amountKobo = (int) ($data['amount_kobo'] ?? 0);
        $productSlug = (string) ($data['product_slug'] ?? '');
        $customerReference = (string) ($data['customer_reference'] ?? '');

        if ($sourceAccountId === '') {
            throw new InvalidArgumentException('An Anchor source deposit account id is required.');
        }

        if ($reference === '') {
            throw new InvalidArgumentException('A bill payment reference is required.');
        }

        if ($phoneNumber === '' || $amountKobo <= 0) {
            throw new InvalidArgumentException('A phone number and amount are required.');
        }

        $base = [
            'reference' => $reference,
            'phoneNumber' => $phoneNumber,
            'amount' => $amountKobo,
        ];

        if (in_array($category, ['data', 'electricity', 'cable'], true) && $productSlug === '') {
            throw new InvalidArgumentException('A product slug is required.');
        }

        if (in_array($category, ['electricity', 'cable'], true) && $customerReference === '') {
            throw new InvalidArgumentException('A customer reference is required.');
        }

        [$type, $attributes] = match ($category) {
            'data' => ['Data', $base + ['productSlug' => $productSlug]],
            'electricity' => ['Electricity', $base + [
                'meterAccountNumber' => $customerReference,
                'productSlug' => $productSlug,
            ]],
            'cable' => ['Television', $base + [
                'smartCardNumber' => $customerReference,
                'productSlug' => $productSlug,
            ]],
            default => ['Airtime', $base + ['provider' => (string) ($data['provider'] ?? '')]],
        };

        if ($type === 'Airtime' && $attributes['provider'] === '') {
            throw new InvalidArgumentException('An airtime provider is required.');
        }

        $response = $this->client->post('/api/v1/bills', [
            'data' => [
                'type' => $type,
                'attributes' => $attributes,
                'relationships' => [
                    'account' => [
                        'data' => [
                            'id' => $sourceAccountId,
                            'type' => 'DepositAccount',
                        ],
                    ],
                ],
            ],
        ], ['x-anchor-idempotent-key' => $reference]);

        return $this->normaliseBillPayment($response, $reference);
    }

    public function fetchBill(string $billId): array
    {
        $response = $this->client->get('/api/v1/bills/'.rawurlencode($billId));

        return $this->normaliseBillPayment($response);
    }

    public function validateBillCustomer(string $productSlug, string $customerReference): array
    {
        $response = $this->client->get(
            '/api/v1/bills/customer-validation/'.rawurlencode($productSlug).'/'.rawurlencode($customerReference)
        );

        $attributes = $response['data']['attributes'] ?? [];

        return [
            'customer_name' => (string) ($attributes['customerName'] ?? $attributes['name'] ?? ''),
            'customer_number' => (string) ($attributes['customerNumber'] ?? ''),
            'customer_address' => (string) ($attributes['customerAddress'] ?? $attributes['address'] ?? ''),
            'raw' => $response['data'] ?? [],
        ];
    }

    public function verifyTransaction(string $providerReference): array
    {
        $transfer = $this->verifyTransferById($providerReference);

        return [
            'status' => $transfer['status'],
            'amount_kobo' => $transfer['amount_kobo'],
            'reference' => $transfer['reference'],
        ];
    }

    public function validateWebhookSignature(string $payload, string $signature): bool
    {
        $token = $this->client->webhookToken();

        if ($token === null || $token === '' || $signature === '') {
            return false;
        }

        $hexDigest = base64_encode(hash_hmac('sha1', $payload, $token));
        $binaryDigest = base64_encode(hash_hmac('sha1', $payload, $token, true));

        return hash_equals($hexDigest, $signature) || hash_equals($binaryDigest, $signature);
    }

    public function parseDepositWebhook(array $payload): array
    {
        $event = (string) ($payload['type'] ?? $payload['event'] ?? '');

        return [
            'event' => $event,
            'reference' => (string) ($payload['id'] ?? ''),
            'amount_kobo' => 0,
            'account_number' => '',
            'status' => 'pending',
        ];
    }

    public function verifyBvn(string $bvn, string $accountNumber, string $bankCode): ?array
    {
        throw new RuntimeException('BVN verification is handled through Anchor customer KYC.');
    }

    private function waitForAccountNumber(string $accountId, int $attempts = 5): array
    {
        $lastException = null;

        for ($attempt = 1; $attempt <= $attempts; $attempt++) {
            try {
                $accountNumber = $this->getAccountNumber($accountId);

                if ($accountNumber !== null) {
                    return $accountNumber;
                }
            } catch (AnchorApiException $e) {
                $lastException = $e;
            }

            if ($attempt < $attempts) {
                usleep(400_000);
            }
        }

        throw new AnchorApiException(
            'Anchor account number is not available yet.',
            404,
            'account_number_pending',
            $lastException,
        );
    }

    private function normaliseAccountNumber(array $item): array
    {
        $attributes = $item['attributes'] ?? [];
        $bank = $attributes['bank'] ?? [];

        return [
            'id' => (string) ($item['id'] ?? ''),
            'account_number' => (string) ($attributes['accountNumber'] ?? ''),
            'account_name' => (string) ($attributes['accountName'] ?? ''),
            'bank_name' => (string) ($bank['name'] ?? ''),
            'bank_code' => (string) ($bank['nipCode'] ?? $bank['bankCode'] ?? ''),
            'bank_id' => $bank['id'] ?? null,
            'status' => (string) ($attributes['status'] ?? ''),
            'is_default' => (bool) ($attributes['isDefault'] ?? false),
            'permanent' => (bool) ($attributes['permanent'] ?? false),
            'bank' => $bank,
        ];
    }

    private function normaliseTransfer(array $response, ?string $fallbackReference = null): array
    {
        $transfer = $response['data'] ?? [];
        $attributes = $transfer['attributes'] ?? [];

        return [
            'id' => (string) ($transfer['id'] ?? ''),
            'reference' => (string) ($attributes['reference'] ?? $fallbackReference ?? ''),
            'provider_reference' => (string) ($transfer['id'] ?? ''),
            'status' => AnchorStatus::normalize($attributes['status'] ?? null),
            'raw_status' => (string) ($attributes['status'] ?? ''),
            'amount_kobo' => (int) ($attributes['amount'] ?? 0),
            'type' => (string) ($transfer['type'] ?? ''),
            'raw' => $transfer,
        ];
    }

    private function normaliseBillPayment(array $response, ?string $fallbackReference = null): array
    {
        $bill = $response['data'] ?? [];
        $attributes = $bill['attributes'] ?? [];
        $detail = is_array($attributes['detail'] ?? null) ? $attributes['detail'] : [];

        return [
            'id' => (string) ($bill['id'] ?? ''),
            'reference' => (string) ($attributes['reference'] ?? $fallbackReference ?? ''),
            'provider_reference' => (string) ($bill['id'] ?? ''),
            'status' => AnchorStatus::normalize($attributes['status'] ?? null),
            'raw_status' => (string) ($attributes['status'] ?? ''),
            'amount_kobo' => (int) ($attributes['amount'] ?? 0),
            'commission_kobo' => (int) ($attributes['commissionAmount'] ?? 0),
            'phone_number' => (string) ($attributes['phoneNumber'] ?? ''),
            'category' => (string) ($attributes['category'] ?? ''),
            'provider' => (string) ($detail['provider'] ?? ''),
            'product' => (string) ($detail['product'] ?? ''),
            'raw' => $bill,
        ];
    }

    private function splitName(string $fullName): array
    {
        $parts = preg_split('/\s+/', trim($fullName)) ?: [];
        $parts = array_values(array_filter($parts, fn (string $part) => $part !== ''));

        $first = $parts[0] ?? '';
        $last = count($parts) > 1 ? $parts[count($parts) - 1] : $first;
        $middle = count($parts) > 2
            ? implode(' ', array_slice($parts, 1, count($parts) - 2))
            : '';

        return array_filter([
            'firstName' => $first,
            'middleName' => $middle,
            'lastName' => $last,
        ], fn (string $value) => $value !== '');
    }

    private function normaliseGender(string $gender): string
    {
        return match (strtolower(trim($gender))) {
            'male', 'm' => 'Male',
            'female', 'f' => 'Female',
            default => 'Others',
        };
    }

    private function nairaToKobo(mixed $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }
}
