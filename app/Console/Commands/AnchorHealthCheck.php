<?php

namespace App\Console\Commands;

use App\Services\Payment\Anchor\AnchorClient;
use App\Services\Payment\Anchor\AnchorProvider;
use Illuminate\Console\Command;

class AnchorHealthCheck extends Command
{
    protected $signature = 'anchor:health-check';

    protected $description = 'Validate Anchor credentials, connectivity, platform account and webhook token';

    public function handle(): int
    {
        $baseUrl = (string) config('services.anchor.base_url');
        $apiKey = (string) config('services.anchor.api_key');
        $webhookToken = (string) config('services.anchor.webhook_token');
        $platformAccountId = (string) config('services.anchor.platform_account_id');

        $this->line('Base URL: '.$baseUrl);
        $this->line('Environment: '.config('app.env'));
        $this->line('Platform account: '.($platformAccountId !== '' ? $platformAccountId : '(not configured)'));

        if ($apiKey === '') {
            $this->error('ANCHOR_API_KEY is not configured.');

            return self::FAILURE;
        }

        if ($webhookToken === '') {
            $this->warn('ANCHOR_WEBHOOK_TOKEN is not configured; webhook requests will be rejected.');
        } else {
            $this->info('Webhook token is configured.');
            if (strlen($webhookToken) < 16) {
                $this->warn('ANCHOR_WEBHOOK_TOKEN is weak; rotate it in the Anchor dashboard and .env before go-live.');
            }
        }

        if (str_contains($baseUrl, 'getanchor.co') && ! str_contains($baseUrl, 'sandbox') && config('app.env') !== 'production') {
            $this->warn('Live Anchor URL is configured while APP_ENV is not "production".');
        }

        try {
            $provider = new AnchorProvider(new AnchorClient($baseUrl, $apiKey, $webhookToken));
            $banks = $provider->getBanks();
            $this->info('Anchor connection OK. Banks returned: '.count($banks));

            if ($platformAccountId !== '') {
                $balance = $provider->getBalance($platformAccountId);
                $this->line('Platform available balance: ₦'.number_format($balance['available_balance_kobo'] / 100, 2));
                $this->line('Platform ledger balance: ₦'.number_format($balance['ledger_balance_kobo'] / 100, 2));
            }
        } catch (\Throwable $e) {
            $this->error('Anchor health check failed: '.$e->getMessage());

            return self::FAILURE;
        }

        return self::SUCCESS;
    }
}
