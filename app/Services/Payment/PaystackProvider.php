<?php

namespace App\Services\Payment;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PaystackProvider implements PaymentProviderInterface
{
    private ?string $secretKey;
    private string $baseUrl = 'https://api.paystack.co';

    public function __construct()
    {
        $this->secretKey = config('services.paystack.secret_key') ?: 'sk_test_mock';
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
        if (!$this->secretKey || $this->secretKey === 'sk_test_mock') {
            return $this->createMockVirtualAccount($userData);
        }
        $customer = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/customer", [
                'email' => $userData['email'] ?? "{$userData['phone']}@daili.app",
                'first_name' => explode(' ', $userData['full_name'])[0],
                'last_name' => explode(' ', $userData['full_name'])[1] ?? '',
                'phone' => $userData['phone'],
            ])->json();

        if (!($customer['status'] ?? false)) {
            throw new \Exception('Paystack customer creation failed: ' . ($customer['message'] ?? 'unknown'));
        }

        $dva = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/dedicated_account", [
                'customer' => $customer['data']['customer_code'],
                'preferred_bank' => 'wema-bank',
            ])->json();

        if (!($dva['status'] ?? false)) {
            throw new \Exception('Paystack DVA creation failed: ' . ($dva['message'] ?? 'unknown'));
        }

        return [
            'account_number' => $dva['data']['account_number'],
            'account_name' => $dva['data']['account_name'],
            'bank_name' => $dva['data']['bank']['name'],
            'bank_code' => $dva['data']['bank']['id'],
            'provider_reference' => $dva['data']['id'],
        ];
    }

    public function initiateTransfer(array $data): array
    {
        $recipient = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/transferrecipient", [
                'type' => 'nuban',
                'name' => $data['account_name'],
                'account_number' => $data['account_number'],
                'bank_code' => $data['bank_code'],
                'currency' => 'NGN',
            ])->json();

        if (!($recipient['status'] ?? false)) {
            throw new \Exception('Transfer recipient creation failed');
        }

        $transfer = Http::withHeaders($this->headers())
            ->post("{$this->baseUrl}/transfer", [
                'source' => 'balance',
                'amount' => $data['amount_kobo'],
                'recipient' => $recipient['data']['recipient_code'],
                'reason' => $data['description'] ?? 'DAILI withdrawal',
                'reference' => $data['reference'],
            ])->json();

        return [
            'reference' => $data['reference'],
            'provider_reference' => $transfer['data']['transfer_code'] ?? null,
            'status' => $transfer['data']['status'] ?? 'failed',
        ];
    }

    public function verifyTransaction(string $providerReference): array
    {
        $response = Http::withHeaders($this->headers())
            ->get("{$this->baseUrl}/transaction/verify/{$providerReference}")
            ->json();

        return [
            'status' => $response['data']['status'] ?? 'failed',
            'amount_kobo' => $response['data']['amount'] ?? 0,
            'reference' => $response['data']['reference'] ?? '',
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
            'reference' => $payload['data']['reference'] ?? '',
            'amount_kobo' => $payload['data']['amount'] ?? 0,
            'account_number' => $payload['data']['dedicated_account']['account_number'] ?? '',
            'status' => $payload['data']['status'] ?? 'failed',
        ];
    }

    public function getBanks(): array
    {
        throw new \Exception('Bank listing is not supported on the Paystack provider.');
    }

    public function resolveAccount(string $accountNumber, string $bankCode): array
    {
        throw new \Exception('Account resolution is not supported on the Paystack provider.');
    }

    public function verifyBvn(string $bvn, string $accountNumber, string $bankCode): array
    {
        throw new \Exception('BVN verification is not supported on the Paystack provider.');
    }

    private function createMockVirtualAccount(array $userData): array
    {
        $phone = $userData['phone'];
        return [
            'account_number' => '9' . substr($phone, 1, 9),
            'account_name' => 'DAILI/' . strtoupper($userData['full_name']),
            'bank_name' => 'Wema Bank',
            'bank_code' => '035',
            'provider_reference' => 'mock_' . uniqid(),
        ];
    }
}