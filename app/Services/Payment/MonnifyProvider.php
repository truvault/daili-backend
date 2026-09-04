<?php

namespace App\Services\Payment;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class MonnifyProvider implements PaymentProviderInterface
{
    private string $baseUrl;
    private string $apiKey;
    private string $secretKey;
    private string $contractCode;

    private const TOKEN_TTL = 50; // minutes (Monnify tokens last ~60min)

    public function __construct()
    {
        $this->baseUrl     = rtrim(config('services.monnify.base_url', 'https://sandbox.monnify.com'), '/');
        $this->apiKey      = config('services.monnify.api_key');
        $this->secretKey   = config('services.monnify.secret_key');
        $this->contractCode = config('services.monnify.contract_code');
    }

    private function accessToken(bool $refresh = false): string
    {
        $cacheKey = 'monnify_token_' . md5($this->baseUrl . $this->apiKey);

        if (!$refresh && $cached = Cache::get($cacheKey)) {
            return $cached;
        }

        $response = Http::withBasicAuth($this->apiKey, $this->secretKey)
            ->post("{$this->baseUrl}/api/v1/auth/login")
            ->json();

        $token = $response['responseBody']['accessToken'] ?? '';

        if ($token) {
            Cache::put($cacheKey, $token, now()->addMinutes(self::TOKEN_TTL));
        }

        return $token;
    }

    private function headers(): array
    {
        return [
            'Authorization' => 'Bearer ' . $this->accessToken(),
            'Content-Type' => 'application/json',
        ];
    }

    private function requestWithRetry(callable $callback)
    {
        $result = $callback();

        $isAuthError = isset($result['requestSuccessful'])
            && $result['requestSuccessful'] === false
            && isset($result['responseMessage'])
            && str_contains(mb_strtolower($result['responseMessage']), 'unauthorized');

        if ($isAuthError) {
            Cache::forget('monnify_token_' . md5($this->baseUrl . $this->apiKey));
            $result = $callback();
        }

        return $result;
    }

    /**
     * Fetch all banks supported by Monnify.
     *
     * @return array<int, array{name:string, code:string}>
     */
    public function getBanks(): array
    {
        try {
            $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
                ->get("{$this->baseUrl}/api/v1/banks")
                ->json());
        } catch (\Exception $e) {
            return self::FALLBACK_BANKS;
        }

        $body = $response['responseBody'] ?? [];

        if (isset($response['requestSuccessful']) && $response['requestSuccessful'] !== true) {
            return self::FALLBACK_BANKS;
        }

        $live = collect($body)->map(fn ($b) => [
            'name' => $b['name'] ?? '',
            'code' => (string)($b['code'] ?? ''),
        ])->filter(fn ($b) => $b['name'] !== '' && $b['code'] !== '')->values()->all();

        return $live !== [] ? $live : self::FALLBACK_BANKS;
    }

    /**
     * Static list used whenever the Monnify banks API is unreachable, so the
     * Pay/Send bank picker still renders a usable list.
     *
     * @var array<int, array{name:string, code:string}>
     */
    private const FALLBACK_BANKS = [
        ['name' => 'Access Bank', 'code' => '044'],
        ['name' => 'Access (Diamond) Bank', 'code' => '063'],
        ['name' => 'Citibank Nigeria', 'code' => '023'],
        ['name' => 'Ecobank Nigeria', 'code' => '050'],
        ['name' => 'Fidelity Bank', 'code' => '070'],
        ['name' => 'First Bank of Nigeria', 'code' => '011'],
        ['name' => 'First City Monument Bank (FCMB)', 'code' => '214'],
        ['name' => 'Globus Bank', 'code' => '00103'],
        ['name' => 'Guaranty Trust Bank (GTBank)', 'code' => '058'],
        ['name' => 'Heritage Bank', 'code' => '030'],
        ['name' => 'Jaiz Bank', 'code' => '301'],
        ['name' => 'Keystone Bank', 'code' => '082'],
        ['name' => 'Kuda Microfinance Bank', 'code' => '50211'],
        ['name' => 'Moniepoint Microfinance Bank', 'code' => '50515'],
        ['name' => 'Opay', 'code' => '999992'],
        ['name' => 'PalmPay', 'code' => '999991'],
        ['name' => 'Parallex Bank', 'code' => '104'],
        ['name' => 'Polaris Bank', 'code' => '076'],
        ['name' => 'Providus Bank', 'code' => '101'],
        ['name' => 'Stanbic IBTC Bank', 'code' => '221'],
        ['name' => 'Standard Chartered Bank', 'code' => '068'],
        ['name' => 'Sterling Bank', 'code' => '232'],
        ['name' => 'Suntrust Bank', 'code' => '100'],
        ['name' => 'TAJ Bank', 'code' => '302'],
        ['name' => 'Union Bank of Nigeria', 'code' => '032'],
        ['name' => 'United Bank for Africa (UBA)', 'code' => '033'],
        ['name' => 'Unity Bank', 'code' => '215'],
        ['name' => 'Wema Bank', 'code' => '035'],
        ['name' => 'Zenith Bank', 'code' => '057'],
    ];

    /**
     * Resolve (name-enquiry) a beneficiary account.
     *
     * @return array{account_name:string, account_number:string, bank_code:string, bank_name:string}
     */
    public function resolveAccount(string $accountNumber, string $bankCode): array
    {
        $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/api/v2/disbursements/account/validate", [
                'accountNumber' => $accountNumber,
                'bankCode' => $bankCode,
            ])
            ->json());

        if ((($response['requestSuccessful'] ?? false) !== true) || empty($response['responseBody'])) {
            throw new \Exception('Account could not be verified: ' . ($response['responseMessage'] ?? 'invalid account'));
        }

        $body = $response['responseBody'];

        return [
            'account_name' => $body['accountName'] ?? '',
            'account_number' => $body['accountNumber'] ?? $accountNumber,
            'bank_code' => (string)($body['bankCode'] ?? $bankCode),
            'bank_name' => $body['bankName'] ?? '',
        ];
    }

    public function createVirtualAccount(array $userData): array
    {
        $accountReference = 'DAILI-VA-' . ($userData['phone'] ?: substr(md5($userData['email']), 0, 10));
        $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/api/v1/bank-transfer/reserved-accounts", [
                'accountName' => $userData['full_name'],
                'currencyCode' => 'NGN',
                'contractCode' => $this->contractCode,
                'accountReference' => $accountReference,
                'customerEmail' => $userData['email'],
                'customerName' => $userData['full_name'],
                'getAllAvailableBanks' => true,
            ])
            ->json());

        if (($response['requestSuccessful'] ?? false) !== true) {
            throw new \Exception('Monnify VA creation failed: ' . ($response['responseMessage'] ?? 'unknown'));
        }

        $body = $response['responseBody'] ?? [];

        // Monnify may return the reserved account fields directly on the body,
        // or nested under an `accounts` array (when getAllAvailableBanks is on).
        $primary = $body['accounts'][0] ?? $body;

        if (empty($primary['accountNumber'])) {
            throw new \Exception('Monnify VA creation failed: no account number returned.');
        }

        return [
            'account_number' => $primary['accountNumber'] ?? '',
            'account_name' => $primary['accountName'] ?? ($body['accountName'] ?? ($userData['full_name'] ?? '')),
            'bank_name' => $primary['bankName'] ?? '',
            'bank_code' => (string)($primary['bankCode'] ?? ($body['bankCode'] ?? '') ?: ''),
            'provider_reference' => $body['accountReference'] ?? $accountReference,
        ];
    }

    public function initiateTransfer(array $data): array
    {
        $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/api/v2/disbursements/single", [
                'amount' => (string)($data['amount_kobo'] / 100),
                'reference' => $data['reference'],
                'paymentDescription' => $data['description'] ?? 'DAILI withdrawal',
                'currency' => 'NGN',
                'destinationBankCode' => $data['bank_code'],
                'destinationAccountNumber' => $data['account_number'],
                'destinationAccountName' => $data['account_name'] ?? '',
            ])
            ->json());

        if ((($response['requestSuccessful'] ?? false) !== true) || empty($response['responseBody'])) {
            throw new \Exception('Monnify transfer initiation failed: ' . ($response['responseMessage'] ?? 'unknown'));
        }

        return [
            'reference' => $data['reference'],
            'provider_reference' => $response['responseBody']['reference'] ?? $data['reference'],
            'status' => $response['responseBody']['status'] ?? 'pending',
        ];
    }

    /**
     * Query the status of a disbursement (transfer).
     */
    public function verifyDisbursement(string $providerReference): array
    {
        $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/api/v2/disbursements/search", [
                'page' => 0,
                'size' => 10,
                'transactionReference' => $providerReference,
            ])
            ->json());

        $items = $response['responseBody']['content'] ?? [];
        $item = collect($items)->first(fn ($t) => ($t['reference'] ?? '') === $providerReference) ?? ($items[0] ?? null);

        if (!$item) {
            return ['status' => 'unknown', 'provider_reference' => $providerReference];
        }

        $rawStatus = mb_strtoupper((string)($item['status'] ?? ''));

        $status = match ($rawStatus) {
            'SUCCESS', 'SUCCESSFUL', 'SUCCESSFUL_DISBURSEMENT' => 'success',
            'PENDING', 'IN_PROGRESS', 'PROCESSING' => 'pending',
            'FAILED', 'REVERSED', 'EXPIRED', 'CANCELLED', 'CONFLICT' => 'failed',
            default => 'pending',
        };

        return [
            'status' => $status,
            'provider_reference' => $providerReference,
            'amount_kobo' => isset($item['amount']) ? (int)round(((float)$item['amount']) * 100) : 0,
        ];
    }

    /**
     * Verify a BVN against a bank account number (KYC) via Monnify.
     *
     * NOTE: Monnify's BVN verification endpoints are live-only and bill
     * per successful check. Falls back gracefully on non-availability.
     *
     * @return array{bvn:string, account_number:string, account_name:string, match:bool, match_score:?int} | null
     */
    public function verifyBvn(string $bvn, string $accountNumber, string $bankCode): ?array
    {
        try {
            $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
                ->post("{$this->baseUrl}/api/v1/vas/bvn-account-match", [
                    'bvn' => $bvn,
                    'accountNumber' => $accountNumber,
                    'bankCode' => $bankCode,
                ])
                ->json());

            if (($response['requestSuccessful'] ?? false) !== true) {
                return null;
            }

            $body = $response['responseBody'] ?? [];
            $matchStatus = mb_strtoupper((string)($body['matchStatus'] ?? ''));

            return [
                'bvn' => (string)($body['bvn'] ?? $bvn),
                'account_number' => (string)($body['accountNumber'] ?? $accountNumber),
                'account_name' => (string)($body['accountName'] ?? ''),
                'match' => $matchStatus === 'FULL_MATCH',
                'match_score' => isset($body['matchPercentage']) ? (int)$body['matchPercentage'] : null,
            ];
        } catch (\Throwable $e) {
            \Log::warning('Monnify BVN verification unavailable: ' . $e->getMessage());
            return null;
        }
    }

    public function verifyTransaction(string $providerReference): array
    {
        $response = $this->requestWithRetry(fn () => Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/api/v1/merchant/transactions/query", [
                'paymentReference' => $providerReference,
            ])
            ->json());

        $body = $response['responseBody'] ?? [];
        $rawStatus = mb_strtoupper($body['transactionStatus'] ?? 'FAILED');

        $status = match ($rawStatus) {
            'SUCCESS' => 'success',
            'PENDING' => 'pending',
            'EXPIRED', 'FAILED', 'REVERSED' => 'failed',
            default => 'failed',
        };

        return [
            'status' => $status,
            'amount_kobo' => (int)round(((float)($body['amountPaid'] ?? 0)) * 100),
            'reference' => $body['paymentReference'] ?? '',
        ];
    }

    public function validateWebhookSignature(string $payload, string $signature): bool
    {
        $clientSecret = config('services.monnify.client_secret');
        if (empty($clientSecret)) return false;

        $hash = hash_hmac('sha512', $payload, $clientSecret);
        return hash_equals($hash, $signature);
    }

    public function parseDepositWebhook(array $payload): array
    {
        $data = $payload['data'] ?? [];
        $status = ($data['paymentStatus'] ?? '') === 'PAID' ? 'success' : 'failed';

        return [
            'reference' => $data['paymentReference'] ?? '',
            'amount_kobo' => (int)round(((float)($data['amountPaid'] ?? 0)) * 100),
            'account_number' => $data['accountNumber'] ?? '',
            'status' => $status,
        ];
    }
}
