<?php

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
            'Content-Type' => 'application/json',
        ];
    }

    public function createVirtualAccount(array $userData): array
    {
        $response = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/virtual-account-numbers", [
                'email' => $userData['email'] ?? "{$userData['phone']}@daili.app",
                'is_permanent' => true,
                'bvn' => $userData['bvn'] ?? null,
                'tx_ref' => 'DAILI-VA-' . $userData['phone'],
                'phonenumber' => $userData['phone'],
                'firstname' => explode(' ', $userData['full_name'])[0],
                'lastname' => explode(' ', $userData['full_name'])[1] ?? '',
                'narration' => 'DAILI savings account for ' . $userData['full_name'],
            ])->json();

        if (($response['status'] ?? '') !== 'success') {
            throw new \Exception('Flutterwave VA creation failed: ' . ($response['message'] ?? 'unknown'));
        }

        return [
            'account_number' => $response['data']['account_number'],
            'account_name' => $response['data']['account_name'],
            'bank_name' => $response['data']['bank_name'],
            'bank_code' => null,
            'provider_reference' => $response['data']['order_ref'],
        ];
    }

    public function initiateTransfer(array $data): array
    {
        $response = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/transfers", [
                'account_bank' => $data['bank_code'],
                'account_number' => $data['account_number'],
                'amount' => $data['amount_kobo'] / 100,
                'narration' => $data['description'] ?? 'DAILI withdrawal',
                'currency' => 'NGN',
                'reference' => $data['reference'],
                'callback_url' => route('webhooks.flutterwave'),
                'debit_currency' => 'NGN',
            ])->json();

        return [
            'reference' => $data['reference'],
            'provider_reference' => $response['data']['id'] ?? null,
            'status' => ($response['status'] === 'success') ? 'pending' : 'failed',
        ];
    }

    public function verifyTransaction(string $providerReference): array
    {
        $response = Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/transactions/{$providerReference}/verify")
            ->json();

        return [
            'status' => $response['data']['status'] ?? 'failed',
            'amount_kobo' => (int)(($response['data']['amount'] ?? 0) * 100),
            'reference' => $response['data']['tx_ref'] ?? '',
        ];
    }

    public function validateWebhookSignature(string $payload, string $signature): bool
    {
        return $signature === config('services.flutterwave.secret_hash');
    }

    public function parseDepositWebhook(array $payload): array
    {
        return [
            'reference' => $payload['txRef'] ?? $payload['data']['tx_ref'] ?? '',
            'amount_kobo' => (int)(($payload['amount'] ?? $payload['data']['amount'] ?? 0) * 100),
            'account_number' => $payload['data']['virtual_account_number'] ?? '',
            'status' => strtolower($payload['status'] ?? 'failed') === 'successful' ? 'success' : 'failed',
        ];
    }

    public function getBanks(): array
    {
        throw new \Exception('Bank listing is not supported on the Flutterwave provider.');
    }

    public function resolveAccount(string $accountNumber, string $bankCode): array
    {
        throw new \Exception('Account resolution is not supported on the Flutterwave provider.');
    }

    public function verifyBvn(string $bvn, string $accountNumber, string $bankCode): array
    {
        throw new \Exception('BVN verification is not supported on the Flutterwave provider.');
    }
}