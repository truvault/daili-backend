<?php

namespace App\Console\Commands;

use App\Models\Debtor;
use App\Models\User;
use App\Services\Payment\MonnifyProvider;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

class SimulateMonnifyDeposit extends Command
{
    protected $signature = 'daili:simulate-deposit
        {email? : The owner email of the receiving DAILI (main) wallet}
        {amount? : Amount in naira to deposit}
        {--ref= : Optional DAILI debtor reference code (e.g. DR-XXXX) to test auto debt-recording}
        {--raw : Print the signed payload the simulator would send, without dispatching}
        {--url= : Override the base URL the webhook is POSTed to (defaults to APP_URL)}
    ';

    protected $description = 'Dev tool: simulate an inbound Monnify deposit webhook against the local webhook route (no tunnel needed).';

    public function handle(MonnifyProvider $monnify): int
    {
        $email = $this->argument('email');
        $amountNaira = $this->argument('amount');

        if (!$this->option('raw')) {
            if (!$email) {
                $this->error('Provide the receiving user email: php artisan daili:simulate-deposit {email} {amount}');
                return self::FAILURE;
            }
            $amountNaira = $amountNaira ?? $this->ask('Amount to deposit (naira)');
        }

        $user = $email ? User::where('email', $email)->first() : null;
        if ($email && !$user) {
            $this->error("No user found with email {$email}");
            return self::FAILURE;
        }

        $amountKobo = $amountNaira !== null && $amountNaira !== ''
            ? (int) round((float) $amountNaira * 100)
            : 0;

        $refCode = $this->option('ref');
        $reference = $this->buildReference($refCode);

        $accountNumber = $user?->virtualAccount?->account_number ?? '0013113845';

        $payload = $this->buildPayload($accountNumber, $amountKobo, $reference);

        $clientSecret = (string) config('services.monnify.client_secret');
        $signature = hash_hmac('sha512', $payload, $clientSecret);

        if ($this->option('raw')) {
            $this->info("Signed payload (amountKobo={$amountKobo}, ref={$reference}):");
            $this->line($payload);
            $this->info("Signature (monnify-signature): {$signature}");
            return self::SUCCESS;
        }

        $url = $this->option('url')
            ? rtrim($this->option('url'), '/') . '/api/v1/webhooks/monnify'
            : route('webhooks.monnify');

        $this->info("POST {$url}");
        $this->info("  account: {$accountNumber}");
        $this->info("  amount:  " . number_format($amountKobo / 100, 2) . " NGN");
        $this->info("  ref:     {$reference}");

        try {
            $resp = Http::withHeaders([
                'monnify-signature' => $signature,
                'Content-Type' => 'application/json',
            ])->post($url, json_decode($payload, true));
        } catch (\Throwable $e) {
            $this->error("HTTP dispatch failed ({$e->getMessage()}). Is Apache running? Try: php artisan serve --port=8000");
            return self::FAILURE;
        }

        $this->info("HTTP {$resp->status()}: {$resp->body()}");

        // Inspect results for the user
        $wallet = $user->wallet;
        $this->newLine();
        $this->info('=== MAIN WALLET AFTER DEPOSIT ===');
        $this->line("total_balance: " . number_format(($wallet->total_balance_kobo ?? 0) / 100, 2));
        $this->line("saved_amount:  " . number_format(($wallet->saved_amount_kobo ?? 0) / 100, 2));
        $this->line("available:     " . number_format(($wallet->available_balance_kobo ?? ($wallet->total_balance_kobo - $wallet->saved_amount_kobo)) / 100, 2));

        if ($refCode) {
            $debtor = Debtor::where('user_id', $user->id)->where('reference_code', $refCode)->first();
            if ($debtor) {
                $this->line("debtor '{$debtor->name}' balance after: " . number_format($debtor->balance_kobo / 100, 2) . " / " . number_format($debtor->amount_kobo / 100, 2));
            }
        }

        return self::SUCCESS;
    }

    private function buildReference(?string $refCode): string
    {
        if ($refCode) {
            $refCode = strtoupper(trim($refCode));
            return 'MNFY|' . $refCode . '|' . now()->format('YmdHis');
        }
        return 'MNFY|' . strtoupper(substr(md5((string) microtime(true)), 0, 12));
    }

    private function buildPayload(string $accountNumber, int $amountKobo, string $reference): string
    {
        $amountNaira = $amountKobo / 100;
        $arr = [
            'eventType' => 'SUCCESSFUL_TRANSACTION',
            'eventData' => [],
            'data' => [
                'paymentReference'   => $reference,
                'amountPaid'         => $amountNaira,
                'amount'             => $amountNaira,
                'settlementAmount'   => $amountNaira,
                'paymentStatus'      => 'PAID',
                'paymentMethod'      => 'ACCOUNT_TRANSFER',
                'product'            => ['type' => 'RESERVED_ACCOUNT'],
                'accountNumber'      => $accountNumber,
                'transactionReference' => 'SIM-' . strtoupper(substr(md5($reference), 0, 8)),
                'paymentDate'        => now()->toIso8601String(),
            ],
        ];
        return json_encode($arr, JSON_UNESCAPED_SLASHES);
    }
}
