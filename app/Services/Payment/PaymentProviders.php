<?php
// ============================================================
// app/Services/Payment/PaymentProviderInterface.php
// ============================================================
namespace App\Services\Payment;

interface PaymentProviderInterface
{
    /**
     * Create a dedicated virtual account for a user.
     */
    public function createVirtualAccount(array $userData): array;

    /**
     * Initiate a transfer to a user's bank account.
     * Returns ['reference' => ..., 'status' => pending|success|failed]
     */
    public function initiateTransfer(array $transferData): array;

    /**
     * Verify a transaction by provider reference.
     */
    public function verifyTransaction(string $providerReference): array;

    /**
     * Validate an incoming webhook signature.
     */
    public function validateWebhookSignature(string $payload, string $signature): bool;

    /**
     * Parse a deposit webhook payload into a normalised array.
     * Returns: ['reference', 'amount_kobo', 'account_number', 'status']
     */
    public function parseDepositWebhook(array $payload): array;
}

// ============================================================
// app/Services/Payment/PaystackProvider.php
// ============================================================
namespace App\Services\Payment;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PaystackProvider implements PaymentProviderInterface
{
    private string $secretKey;
    private string $baseUrl = 'https://api.paystack.co';

    public function __construct()
    {
        $this->secretKey = config('services.paystack.secret_key');
    }

    private function headers(): array
    {
        return [
            'Authorization' => "Bearer {$this->secretKey}",
            'Content-Type'  => 'application/json',
        ];
    }

    public function createVirtualAccount(array $userData): array
    {
        // Step 1: Create a Paystack customer
        $customer = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/customer", [
                'email'      => $userData['email'] ?? "{$userData['phone']}@daili.app",
                'first_name' => explode(' ', $userData['full_name'])[0],
                'last_name'  => explode(' ', $userData['full_name'])[1] ?? '',
                'phone'      => $userData['phone'],
            ])->json();

        if (!($customer['status'] ?? false)) {
            throw new \Exception('Paystack customer creation failed: ' . ($customer['message'] ?? 'unknown'));
        }

        // Step 2: Create a dedicated virtual account (DVA)
        $dva = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/dedicated_account", [
                'customer'        => $customer['data']['customer_code'],
                'preferred_bank'  => 'wema-bank',
            ])->json();

        if (!($dva['status'] ?? false)) {
            throw new \Exception('Paystack DVA creation failed: ' . ($dva['message'] ?? 'unknown'));
        }

        return [
            'account_number'     => $dva['data']['account_number'],
            'account_name'       => $dva['data']['account_name'],
            'bank_name'          => $dva['data']['bank']['name'],
            'bank_code'          => $dva['data']['bank']['id'],
            'provider_reference' => $dva['data']['id'],
        ];
    }

    public function initiateTransfer(array $data): array
    {
        // First create a transfer recipient
        $recipient = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/transferrecipient", [
                'type'           => 'nuban',
                'name'           => $data['account_name'],
                'account_number' => $data['account_number'],
                'bank_code'      => $data['bank_code'],
                'currency'       => 'NGN',
            ])->json();

        if (!($recipient['status'] ?? false)) {
            throw new \Exception('Transfer recipient creation failed');
        }

        // Then initiate the transfer
        $transfer = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/transfer", [
                'source'    => 'balance',
                'amount'    => $data['amount_kobo'],
                'recipient' => $recipient['data']['recipient_code'],
                'reason'    => $data['description'] ?? 'DAILI withdrawal',
                'reference' => $data['reference'],
            ])->json();

        return [
            'reference'        => $data['reference'],
            'provider_reference' => $transfer['data']['transfer_code'] ?? null,
            'status'           => $transfer['data']['status'] ?? 'failed',
        ];
    }

    public function verifyTransaction(string $providerReference): array
    {
        $response = Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/transaction/verify/{$providerReference}")
            ->json();

        return [
            'status'       => $response['data']['status'] ?? 'failed',
            'amount_kobo'  => $response['data']['amount'] ?? 0,
            'reference'    => $response['data']['reference'] ?? '',
        ];
    }

    public function validateWebhookSignature(string $payload, string $signature): bool
    {
        $expected = hash_hmac('sha512', $payload, $this->secretKey);
        return hash_equals($expected, $signature);
    }

    public function parseDepositWebhook(array $payload): array
    {
        return [
            'reference'      => $payload['data']['reference'] ?? '',
            'amount_kobo'    => $payload['data']['amount'] ?? 0,
            'account_number' => $payload['data']['dedicated_account']['account_number'] ?? '',
            'status'         => $payload['data']['status'] ?? 'failed',
        ];
    }
}

// ============================================================
// app/Services/Payment/FlutterwaveProvider.php
// ============================================================
namespace App\Services\Payment;

use Illuminate\Support\Facades\Http;

class FlutterwaveProvider implements PaymentProviderInterface
{
    private string $secretKey;
    private string $baseUrl = 'https://api.flutterwave.com/v3';

    public function __construct()
    {
        $this->secretKey = config('services.flutterwave.secret_key');
    }

    private function headers(): array
    {
        return [
            'Authorization' => "Bearer {$this->secretKey}",
            'Content-Type'  => 'application/json',
        ];
    }

    public function createVirtualAccount(array $userData): array
    {
        $response = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/virtual-account-numbers", [
                'email'       => $userData['email'] ?? "{$userData['phone']}@daili.app",
                'is_permanent' => true,
                'bvn'         => $userData['bvn'] ?? null,
                'tx_ref'      => 'DAILI-VA-' . $userData['phone'],
                'phonenumber' => $userData['phone'],
                'firstname'   => explode(' ', $userData['full_name'])[0],
                'lastname'    => explode(' ', $userData['full_name'])[1] ?? '',
                'narration'   => 'DAILI savings account for ' . $userData['full_name'],
            ])->json();

        if (($response['status'] ?? '') !== 'success') {
            throw new \Exception('Flutterwave VA creation failed: ' . ($response['message'] ?? 'unknown'));
        }

        return [
            'account_number'     => $response['data']['account_number'],
            'account_name'       => $response['data']['account_name'],
            'bank_name'          => $response['data']['bank_name'],
            'bank_code'          => null,
            'provider_reference' => $response['data']['order_ref'],
        ];
    }

    public function initiateTransfer(array $data): array
    {
        $response = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/transfers", [
                'account_bank'   => $data['bank_code'],
                'account_number' => $data['account_number'],
                'amount'         => $data['amount_kobo'] / 100,
                'narration'      => $data['description'] ?? 'DAILI withdrawal',
                'currency'       => 'NGN',
                'reference'      => $data['reference'],
                'callback_url'   => route('webhooks.flutterwave'),
                'debit_currency' => 'NGN',
            ])->json();

        return [
            'reference'          => $data['reference'],
            'provider_reference' => $response['data']['id'] ?? null,
            'status'             => ($response['status'] === 'success') ? 'pending' : 'failed',
        ];
    }

    public function verifyTransaction(string $providerReference): array
    {
        $response = Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/transactions/{$providerReference}/verify")
            ->json();

        return [
            'status'      => $response['data']['status'] ?? 'failed',
            'amount_kobo' => (int)(($response['data']['amount'] ?? 0) * 100),
            'reference'   => $response['data']['tx_ref'] ?? '',
        ];
    }

    public function validateWebhookSignature(string $payload, string $signature): bool
    {
        return $signature === config('services.flutterwave.secret_hash');
    }

    public function parseDepositWebhook(array $payload): array
    {
        return [
            'reference'      => $payload['txRef'] ?? $payload['data']['tx_ref'] ?? '',
            'amount_kobo'    => (int)(($payload['amount'] ?? $payload['data']['amount'] ?? 0) * 100),
            'account_number' => $payload['data']['virtual_account_number'] ?? '',
            'status'         => strtolower($payload['status'] ?? 'failed') === 'successful' ? 'success' : 'failed',
        ];
    }
}

// ============================================================
// app/Services/Payment/PaymentManager.php
// ============================================================
namespace App\Services\Payment;

class PaymentManager
{
    public function driver(?string $provider = null): PaymentProviderInterface
    {
        $provider ??= config('services.payment_provider', 'paystack');

        return match ($provider) {
            'paystack'     => app(PaystackProvider::class),
            'flutterwave'  => app(FlutterwaveProvider::class),
            default        => throw new \InvalidArgumentException("Unknown payment provider: {$provider}"),
        };
    }
}
