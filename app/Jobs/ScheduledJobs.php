<?php

namespace App\Jobs;

use App\Models\AutoSaveConfig;
use App\Services\WalletService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class RunAutoSaveJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 60;

    public function handle(WalletService $walletService): void
    {
        $configs = AutoSaveConfig::where('is_active', true)
            ->where(fn($q) => $q->whereNull('next_run_at')->orWhere('next_run_at', '<=', now()))
            ->with(['user.wallet', 'user.streak'])
            ->get();

        Log::info("AutoSave: processing {$configs->count()} configs");

        foreach ($configs as $config) {
            try {
                $tx = $walletService->runAutoSave($config);
                if ($tx) {
                    Log::info("AutoSave success: user={$config->user_id} amount={$tx->amount}");
                }
            } catch (\Exception $e) {
                Log::error("AutoSave failed for user {$config->user_id}: {$e->getMessage()}");
            }
        }
    }
}
