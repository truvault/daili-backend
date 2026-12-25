<?php

namespace App\Services;

use App\Models\AppSetting;

class FeeService
{
    public const STANDARD_WITHDRAWAL = 'fees.standard_withdrawal_percent';

    public const SOFT_LOCK_WITHDRAWAL = 'fees.soft_lock_withdrawal_percent';

    public const HARD_LOCK_EARLY_WITHDRAWAL = 'fees.hard_lock_early_withdrawal_percent';

    public const P2P_TRANSFER = 'fees.p2p_transfer_percent';

    public const WALLET_WITHDRAWAL = 'fees.wallet_withdrawal_percent';

    private const DEFAULTS = [
        self::STANDARD_WITHDRAWAL => 1.0,
        self::SOFT_LOCK_WITHDRAWAL => 1.5,
        self::HARD_LOCK_EARLY_WITHDRAWAL => 5.0,
        self::P2P_TRANSFER => 1.0,
        self::WALLET_WITHDRAWAL => 0.0,
    ];

    /** @var array<string, float>|null */
    private static ?array $resolved = null;

    public function percent(string $key): float
    {
        if (! array_key_exists($key, self::DEFAULTS)) {
            throw new \InvalidArgumentException("Unknown fee setting [{$key}].");
        }

        return self::resolved()[$key];
    }

    public function feeKobo(int $amountKobo, string $key = self::STANDARD_WITHDRAWAL): int
    {
        if ($amountKobo <= 0) {
            return 0;
        }

        return (int) (($amountKobo * $this->percent($key)) / 100);
    }

    public function standardWithdrawalPercent(): float
    {
        return $this->percent(self::STANDARD_WITHDRAWAL);
    }

    public function softLockWithdrawalPercent(): float
    {
        return $this->percent(self::SOFT_LOCK_WITHDRAWAL);
    }

    public function hardLockEarlyWithdrawalPercent(): float
    {
        return $this->percent(self::HARD_LOCK_EARLY_WITHDRAWAL);
    }

    public function p2pTransferPercent(): float
    {
        return $this->percent(self::P2P_TRANSFER);
    }

    public function walletWithdrawalPercent(): float
    {
        return $this->percent(self::WALLET_WITHDRAWAL);
    }

    public function set(string $key, float $percent): void
    {
        if (! array_key_exists($key, self::DEFAULTS)) {
            throw new \InvalidArgumentException("Unknown fee setting [{$key}].");
        }

        if ($percent < 0 || $percent > 100) {
            throw new \InvalidArgumentException('Fee percentage must be between 0 and 100.');
        }

        AppSetting::updateOrCreate(['key' => $key], ['value' => $percent]);
        self::$resolved = null;
    }

    public function reset(): void
    {
        self::$resolved = null;
    }

    /** @return array<string, float> */
    public function all(): array
    {
        return self::resolved();
    }

    /** @return array<string, float> */
    private static function resolved(): array
    {
        if (self::$resolved !== null) {
            return self::$resolved;
        }

        $stored = AppSetting::query()
            ->whereIn('key', array_keys(self::DEFAULTS))
            ->get()
            ->mapWithKeys(fn (AppSetting $setting) => [
                $setting->key => (float) $setting->value,
            ])
            ->all();

        self::$resolved = array_merge(self::DEFAULTS, $stored);

        return self::$resolved;
    }
}
