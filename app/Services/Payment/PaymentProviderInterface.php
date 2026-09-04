<?php

namespace App\Services\Payment;

interface PaymentProviderInterface
{
    public function createVirtualAccount(array $userData): array;
    public function initiateTransfer(array $transferData): array;
    public function verifyTransaction(string $providerReference): array;
    public function validateWebhookSignature(string $payload, string $signature): bool;
    public function parseDepositWebhook(array $payload): array;
    public function getBanks(): array;
    public function resolveAccount(string $accountNumber, string $bankCode): array;
    public function verifyBvn(string $bvn, string $accountNumber, string $bankCode): ?array;
}