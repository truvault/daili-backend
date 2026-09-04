<?php

namespace App\Services;

use App\Models\{AutoSaveConfig, BankAccount, Debtor, DebtorPayment, LedgerEntry, SavingsGoal, Streak, Transaction, User, VirtualAccount, Wallet};
use App\Services\Payment\PaymentManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class WalletService
{
    public function __construct(
        private readonly StreakService $streakService,
        private readonly PaymentManager $paymentManager,
    ) {}

    // ── Get or create wallet ───────────────────────────────────

    public function getOrCreate(User $user): Wallet
    {
        return $user->wallet ?? Wallet::create([
            'user_id'             => $user->id,
            'total_balance_kobo'  => 0,
            'saved_amount_kobo'   => 0,
        ]);
    }

    private function assertKycVerified(User $user): void
    {
        if ($user->kyc_status !== 'verified') {
            throw new \DomainException('KYC verification is required to perform this action.', 403);
        }
    }

    /**
     * Ensure the user has a real virtual account, provisioning (or
     * re-provisioning) a Monnify reserved account when none exists or the
     * current one is not a valid Monnify account.
     */
    public function ensureVirtualAccount(User $user): VirtualAccount
    {
        $va = $user->virtualAccount;

        if (
            $va !== null
            && $va->provider === 'monnify'   // current provider
            && config('services.payment_provider') === 'monnify'
            && !empty($va->account_number)
            && $va->is_active
        ) {
            return $va;
        }

        $vaData = $this->paymentManager->driver('monnify')->createVirtualAccount([
            'full_name' => $user->full_name,
            'phone'     => $user->phone ?? '',
            'email'     => $user->email,
        ]);

        // The account name shown in-app is always the user's full name, even if
        // the provider (Monnify) returns a shortened form for the printed name.
        return VirtualAccount::updateOrCreate(
            ['user_id' => $user->id],
            [
                'provider'          => 'monnify',
                'account_number'    => $vaData['account_number'],
                'account_name'      => $user->full_name,
                'bank_name'         => $vaData['bank_name'],
                'bank_code'         => $vaData['bank_code'] ?? null,
                'provider_reference'=> $vaData['provider_reference'] ?? null,
                'is_active'         => true,
            ]
        );
    }

    // ── Deposit (triggered by webhook) ────────────────────────

    public function processDeposit(User $user, int $amountKobo, string $providerRef, string $provider): Transaction
    {
        return DB::transaction(function () use ($user, $amountKobo, $providerRef, $provider) {
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->first()
                ?? $this->getOrCreate($user);

            $wallet->increment('total_balance_kobo', $amountKobo);

            $tx = Transaction::create([
                'user_id'            => $user->id,
                'type'               => 'deposit',
                'amount_kobo'        => $amountKobo,
                'status'             => 'completed',
                'reference'          => Transaction::generateReference(),
                'provider_reference' => $providerRef,
                'provider'           => $provider,
                'description'        => 'Wallet funding via ' . ucfirst($provider),
            ]);

            $this->applyDebtorAutoPay($user, $amountKobo, $providerRef);

            return $tx;
        });
    }

    protected function applyDebtorAutoPay(User $user, int $amountKobo, string $providerRef): void
    {
        if (!preg_match('/\bDR-[A-Z0-9]{6}\b/', strtoupper($providerRef), $m)) {
            return;
        }

        $debtor = Debtor::where('user_id', $user->id)
            ->where('reference_code', $m[0])
            ->where('status', 'active')
            ->first();

        if (!$debtor || $amountKobo > $debtor->balance_kobo) {
            return;
        }

        try {
            DB::transaction(function () use ($user, $debtor, $amountKobo) {
                DebtorPayment::create([
                    'debtor_id'  => $debtor->id,
                    'user_id'    => $user->id,
                    'amount_kobo'=> $amountKobo,
                    'paid_at'    => now(),
                    'method'     => 'wallet',
                    'note'       => 'Auto-matched via DAILI payment reference ' . $debtor->reference_code,
                ]);

                LedgerEntry::create([
                    'user_id'      => $user->id,
                    'type'         => 'sale',
                    'label'        => 'Credit payment: ' . $debtor->name,
                    'amount_kobo'  => $amountKobo,
                    'category'     => 'credit',
                    'entry_date'   => now(),
                    'note'         => 'Auto-settled via payment reference ' . $debtor->reference_code,
                ]);

                $debtor->decrement('balance_kobo', $amountKobo);
                if ($debtor->balance_kobo <= 0) {
                    $debtor->update(['status' => 'settled', 'settled_at' => now()]);
                }

                app(\App\Services\NotifierService::class)->notifyOnce(
                    $user,
                    'debt_paid_auto',
                    'Debt settled: ' . $debtor->name,
                    'We matched a deposit of N' . number_format($amountKobo / 100, 2)
                        . ' against the outstanding balance for ' . $debtor->name
                        . ' (' . $debtor->reference_code . ').',
                    ['debtor_id' => $debtor->id, 'debtor_ref' => $debtor->reference_code]
                );
            });
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Debtor auto-pay failed for user ' . $user->id . ': ' . $e->getMessage());
        }
    }

    // ── Manual save ───────────────────────────────────────────

    public function manualSave(User $user, int $amountKobo, ?string $goalId = null): Transaction    {
        $this->assertKycVerified($user);
        $this->validateSaveAmount($amountKobo);

        return DB::transaction(function () use ($user, $amountKobo, $goalId) {
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            $this->assertSufficientAvailableBalance($wallet, $amountKobo);

            $wallet->increment('saved_amount_kobo', $amountKobo);

            $goal = null;
            if ($goalId) {
                $goal = SavingsGoal::where('id', $goalId)
                    ->where('user_id', $user->id)
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->firstOrFail();

                $goal->increment('saved_amount_kobo', $amountKobo);

                if ($goal->saved_amount_kobo >= $goal->target_amount_kobo) {
                    $goal->update(['status' => 'completed', 'completed_at' => now()]);
                }
            }

            $tx = Transaction::create([
                'user_id'     => $user->id,
                'goal_id'     => $goalId,
                'type'        => 'save',
                'amount_kobo' => $amountKobo,
                'status'      => 'completed',
                'reference'   => Transaction::generateReference(),
                'provider'    => 'internal',
                'description' => $goal ? "Saved toward {$goal->name}" : 'Manual save',
            ]);

            $this->streakService->recordSave($user);

            return $tx;
        });
    }

    // ── Auto-save (called by cron job) ────────────────────────

    public function runAutoSave(AutoSaveConfig $config): ?Transaction
    {
        $user   = $config->user;
        $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->first();

        if (!$wallet || $wallet->available_balance_kobo < $config->daily_amount_kobo) {
            Log::info("Auto-save skipped for user {$user->id}: insufficient balance");
            // TODO: dispatch InsufficientBalanceNotification
            return null;
        }

        $tx = $this->manualSave($user, $config->daily_amount_kobo, $config->goal_id);

        $config->update([
            'last_run_at' => now(),
            'next_run_at' => now()->addDay()->setHour(7)->setMinute(0)->setSecond(0),
        ]);

        return $tx;
    }

    // ── Withdrawal ────────────────────────────────────────────

    public function initiateWithdrawal(User $user, int $amountKobo, array $bankDetails): Transaction
    {
        $this->assertKycVerified($user);
        return DB::transaction(function () use ($user, $amountKobo, $bankDetails) {
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            $this->assertSufficientAvailableBalance($wallet, $amountKobo);

            // Server-side name enquiry: never trust the client-supplied name.
            $bankDetails = $this->resolveBeneficiary($bankDetails);

            // Create PENDING transaction first — deduct only after provider confirms
            $tx = Transaction::create([
                'user_id'     => $user->id,
                'type'        => 'withdrawal',
                'amount_kobo' => $amountKobo,
                'status'      => 'pending',
                'reference'   => Transaction::generateReference(),
                'provider'    => config('services.payment_provider'),
                'description' => 'Withdrawal to ' . ($bankDetails['account_name'] ?? 'your account'),
                'metadata'    => $bankDetails,
            ]);

            // Attempt transfer via payment provider
            try {
                $result = $this->paymentManager->driver()->initiateTransfer([
                    ...$bankDetails,
                    'amount_kobo' => $amountKobo,
                    'reference'   => $tx->reference,
                ]);

                // Update reference — but NOT status (webhook does that)
                DB::table('transactions')
                    ->where('id', $tx->id)
                    ->update(['provider_reference' => $result['provider_reference']]);

            } catch (\Exception $e) {
                DB::table('transactions')->where('id', $tx->id)->update(['status' => 'failed']);
                throw $e;
            }

            return $tx->fresh();
        });
    }

    public function withdrawFromGoal(User $user, int $amountKobo, string $goalId, array $bankDetails, string $purpose, bool $termsAccepted): Transaction
    {
        $this->assertKycVerified($user);
        return DB::transaction(function () use ($user, $amountKobo, $goalId, $bankDetails, $purpose, $termsAccepted) {
            $goal = SavingsGoal::where('id', $goalId)
                ->where('user_id', $user->id)
                ->where('status', 'active')
                ->lockForUpdate()
                ->firstOrFail();

            // Check lock status
            if ($goal->isHardLocked() && !$goal->isLockExpired()) {
                if (!$goal->terms_accepted && !$termsAccepted) {
                    throw new \DomainException('Accept terms and conditions to withdraw early from hard-locked goal.');
                }
                if (!$goal->terms_accepted && $termsAccepted) {
                    $goal->acceptTerms();
                }
            }

            // Verify sufficient funds in goal
            if ($goal->saved_amount_kobo < $amountKobo) {
                throw new \DomainException('Insufficient funds in goal.');
            }

            // Calculate fee
            $feeKobo = $goal->calculateWithdrawalFee($amountKobo);
            $finalAmountKobo = $amountKobo - $feeKobo;

            // Server-side name enquiry: never trust the client-supplied name.
            $resolvedBank = $this->resolveBeneficiary($bankDetails);

            // Deduct from goal
            $goal->decrement('saved_amount_kobo', $amountKobo);

            // Check if goal completed
            if ($goal->saved_amount_kobo <= 0 && $goal->target_amount_kobo > $goal->saved_amount_kobo) {
                $goal->update(['status' => 'active']);
            }

            // Create unsave transaction (fee is kept as internal)
            $unsaveTx = Transaction::create([
                'user_id'     => $user->id,
                'goal_id'     => $goalId,
                'type'        => 'unsave',
                'amount_kobo' => $amountKobo,
                'status'      => 'completed',
                'reference'   => Transaction::generateReference(),
                'provider'    => 'internal',
                'description' => "Unsave from {$goal->name}" . ($feeKobo > 0 ? " (₦" . ($feeKobo / 100) . " fee)" : ""),
            ]);

            // Now process withdrawal from wallet (the final amount after fee)
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->firstOrFail();
            
            // For goal withdrawal, we don't deduct from main wallet since funds came from goal
            // Instead, we process transfer of the final amount to user's bank
            
            $withdrawalTx = Transaction::create([
                'user_id'     => $user->id,
                'goal_id'     => $goalId,
                'type'        => 'withdrawal',
                'amount_kobo' => $finalAmountKobo,
                'status'      => 'pending',
                'reference'   => Transaction::generateReference(),
                'provider'    => config('services.payment_provider'),
                'description' => "Withdrawal from {$goal->name}" . ($feeKobo > 0 ? " (fee: ₦" . ($feeKobo / 100) . ")" : ""),
                'metadata'    => array_merge($resolvedBank, ['purpose' => $purpose]),
            ]);

            // Attempt transfer via payment provider
            try {
                $result = $this->paymentManager->driver()->initiateTransfer([
                    ...$resolvedBank,
                    'amount_kobo' => $finalAmountKobo,
                    'reference'   => $withdrawalTx->reference,
                ]);

                DB::table('transactions')
                    ->where('id', $withdrawalTx->id)
                    ->update(['provider_reference' => $result['provider_reference']]);

            } catch (\Exception $e) {
                DB::table('transactions')->where('id', $withdrawalTx->id)->update(['status' => 'failed']);
                // Rollback goal deduction
                $goal->increment('saved_amount_kobo', $amountKobo);
                throw $e;
            }

            return $withdrawalTx->fresh();
});
    }

    public function confirmWithdrawal(Transaction $tx): void
    {
        DB::transaction(function () use ($tx) {
            $wallet = Wallet::where('user_id', $tx->user_id)->lockForUpdate()->firstOrFail();

            $wallet->decrement('total_balance_kobo', $tx->amount_kobo);

            // Mark completed — bypass immutability guard via query builder
            DB::table('transactions')->where('id', $tx->id)->update(['status' => 'completed']);
        });
    }

    // ── Helpers ───────────────────────────────────────────────

    private function validateSaveAmount(int $amountKobo): void
    {
        if ($amountKobo < 10000) { // ₦100 minimum
            throw new \InvalidArgumentException('Minimum save amount is ₦100.');
        }
    }

private function assertSufficientAvailableBalance(Wallet $wallet, int $amountKobo): void
    {
        if ($wallet->available_balance_kobo < $amountKobo) {
            throw new \DomainException('Insufficient available balance.');
        }
    }

    // Internal transfer: from saved or goal to available balance
    public function transferToAvailable(User $user, int $amountKobo, string $source, ?string $goalId = null): Transaction
    {
        $this->assertKycVerified($user);
        return DB::transaction(function () use ($user, $amountKobo, $source, $goalId) {
            $wallet = $this->getOrCreate($user);

            if ($source === 'saved') {
                // Transfer from saved balance to available
                if ($wallet->saved_amount_kobo < $amountKobo) {
                    throw new \DomainException('Insufficient saved funds.');
                }

                $wallet->decrement('saved_amount_kobo', $amountKobo);

                $tx = Transaction::create([
                    'user_id' => $user->id,
                    'type' => 'transfer',
                    'amount_kobo' => $amountKobo,
                    'status' => 'completed',
                    'reference' => Transaction::generateReference(),
                    'description' => 'Internal transfer: Saved to Available',
                ]);
            } else {
                // Transfer from goal to available (main wallet)
                $goal = SavingsGoal::where('id', $goalId)
                    ->where('user_id', $user->id)
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($goal->saved_amount_kobo < $amountKobo) {
                    throw new \DomainException('Insufficient funds in goal.');
                }

                // Calculate any applicable fee for early withdrawal
                $feeKobo = $goal->calculateWithdrawalFee($amountKobo);
                $finalAmountKobo = $amountKobo - $feeKobo;

                $goal->decrement('saved_amount_kobo', $amountKobo);
                $wallet->increment('total_balance_kobo', $finalAmountKobo);

                $tx = Transaction::create([
                    'user_id' => $user->id,
                    'type' => 'transfer',
                    'amount_kobo' => $amountKobo,
                    'status' => 'completed',
                    'reference' => Transaction::generateReference(),
                    'description' => "Goal '{$goal->name}' to Available",
                ]);
            }

return $tx;
        });
    }

    // ── Monnify bank & beneficiary helpers ───────────────────

    public function listBanks(): array
    {
        return $this->paymentManager->driver()->getBanks();
    }

    public function resolveAccount(User $user, string $accountNumber, string $bankCode, bool $saveBeneficiary = false): array
    {
        $resolved = $this->paymentManager->driver()->resolveAccount($accountNumber, $bankCode);

        if ($saveBeneficiary && !empty($resolved['account_name'])) {
            $this->saveBeneficiary($user, [
                'account_number' => $resolved['account_number'],
                'bank_code' => $resolved['bank_code'],
                'bank_name' => $resolved['bank_name'],
                'account_name' => $resolved['account_name'],
            ]);
        }

        return $resolved;
    }

    public function saveBeneficiary(User $user, array $bankDetails): BankAccount
    {
        return $user->bankAccounts()->updateOrCreate(
            [
                'account_number' => $bankDetails['account_number'],
                'bank_code' => $bankDetails['bank_code'] ?? null,
            ],
            [
                'bank_name' => $bankDetails['bank_name'] ?? '',
                'account_name' => $bankDetails['account_name'] ?? '',
            ]
        );
    }

    private function resolveBeneficiary(array $bankDetails): array
    {
        try {
            $resolved = $this->paymentManager->driver()->resolveAccount(
                $bankDetails['account_number'],
                $bankDetails['bank_code']
            );

            return array_merge($bankDetails, [
                'account_name' => $resolved['account_name'],
                'bank_name' => $resolved['bank_name'] ?? ($bankDetails['bank_name'] ?? ''),
                'bank_code' => $resolved['bank_code'],
            ]);
        } catch (\Exception $e) {
            // Fall back to client-provided details (e.g. unsupported provider).
            return $bankDetails;
        }
    }
}
