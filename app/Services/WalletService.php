<?php

namespace App\Services;

use App\Models\AutoSaveConfig;
use App\Models\BankAccount;
use App\Models\Debtor;
use App\Models\DebtorPayment;
use App\Models\LedgerEntry;
use App\Models\SavingsGoal;
use App\Models\Transaction;
use App\Models\User;
use App\Models\VirtualAccount;
use App\Models\Wallet;
use App\Services\Payment\Anchor\AnchorOnboardingService;
use App\Services\Payment\PaymentManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class WalletService
{
    public function __construct(
        private readonly StreakService $streakService,
        private readonly PaymentManager $paymentManager,
        private readonly AnchorOnboardingService $onboarding,
    ) {}

    // ── Get or create wallet ───────────────────────────────────

    public function getOrCreate(User $user): Wallet
    {
        return $user->wallet ?? Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => 0,
            'saved_amount_kobo' => 0,
        ]);
    }

    private function assertKycVerified(User $user): void
    {
        if (config('kyc.enforce') && $user->kyc_status !== 'verified') {
            throw new \DomainException('KYC verification is required to perform this action.', 403);
        }
    }

    /**
     * Ensure the user has an active Anchor deposit account. Historical
     * Monnify virtual accounts are retained and deactivated rather than
     * overwritten.
     */
    public function ensureVirtualAccount(User $user): VirtualAccount
    {
        return $this->onboarding->ensureDepositAccount($user);
    }

    /**
     * Settled Anchor wallet ledger, derived only from transactions settled
     * through the user's Anchor deposit account. Internal savings and
     * reversals do not affect this figure.
     *
     * @return array{inflow_kobo: int, outflow_kobo: int, balance_kobo: int}
     */
    public function anchorLedgerKobo(User $user): array
    {
        $totals = Transaction::where('user_id', $user->id)
            ->where('provider', 'anchor')
            ->where('status', 'completed')
            ->selectRaw('type, SUM(amount_kobo) as total')
            ->groupBy('type')
            ->pluck('total', 'type');

        $inflow = (int) ($totals['deposit'] ?? 0);
        $outflow = (int) ($totals['withdrawal'] ?? 0)
            + (int) ($totals['transfer'] ?? 0)
            + (int) ($totals['vtu'] ?? 0);

        return [
            'inflow_kobo' => $inflow,
            'outflow_kobo' => $outflow,
            'balance_kobo' => max(0, $inflow - $outflow),
        ];
    }

    public function walletSnapshot(User $user): array
    {
        $anchor = $this->anchorLedgerKobo($user);
        $wallet = $this->getOrCreate($user);
        $total = min(max(0, $wallet->total_balance_kobo), $anchor['balance_kobo']);
        $saved = min(max(0, $wallet->saved_amount_kobo), $total);

        return [
            'total_balance' => $total / 100,
            'saved_amount' => $saved / 100,
            'available_balance' => ($total - $saved) / 100,
        ];
    }

    // ── Deposit (triggered by webhook) ────────────────────────

    public function processDeposit(User $user, int $amountKobo, string $providerRef, string $provider): Transaction
    {
        return DB::transaction(function () use ($user, $amountKobo, $providerRef, $provider) {
            $existing = Transaction::where('provider', $provider)
                ->where('provider_reference', $providerRef)
                ->where('type', 'deposit')
                ->first();

            if ($existing) {
                Log::info("Duplicate deposit ignored: {$providerRef}");

                return $existing;
            }

            if ($amountKobo <= 0) {
                throw new \DomainException('Deposit amount must be greater than zero.');
            }

            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->first()
                ?? $this->getOrCreate($user);

            $wallet->increment('total_balance_kobo', $amountKobo);

            $origin = $this->originFromReference($user, $providerRef);

            $tx = Transaction::create([
                'user_id' => $user->id,
                'type' => 'deposit',
                'amount_kobo' => $amountKobo,
                'status' => 'completed',
                'reference' => Transaction::generateReference(),
                'provider_reference' => $providerRef,
                'provider' => $provider,
                'description' => 'Account funding'
                    .(! empty($origin['origin']) ? ' · '.$origin['origin'] : ''),
                'metadata' => $origin,
            ]);

            $this->applyDebtorAutoPay($user, $amountKobo, $providerRef);

            return $tx;
        });
    }

    private function originFromReference(User $user, string $providerRef): array
    {
        $prefix = strtoupper(trim(explode('-', $providerRef)[0] ?? ''));
        if ($prefix === '') {
            return [];
        }

        $businessIds = $user->memberships()->pluck('business_id')->all();
        if ($businessIds === []) {
            return [];
        }

        $location = DB::table('business_locations')
            ->whereIn('business_id', $businessIds)
            ->whereRaw('UPPER(code) = ?', [$prefix])
            ->first();

        if (! $location) {
            return [];
        }

        $name = trim((string) $location->name);
        $label = preg_match('/(store|branch|shop|outlet|office)$/i', $name)
            ? $name
            : $name.' Store';

        return [
            'location_id' => $location->id,
            'business_id' => $location->business_id,
            'origin' => $label,
            'store_name' => $name,
        ];
    }

    protected function applyDebtorAutoPay(User $user, int $amountKobo, string $providerRef): void
    {
        if (! preg_match('/\bDR-[A-Z0-9]{6}\b/', strtoupper($providerRef), $m)) {
            return;
        }

        $debtor = Debtor::where('user_id', $user->id)
            ->where('reference_code', $m[0])
            ->where('status', 'active')
            ->first();

        if (! $debtor || $amountKobo > $debtor->balance_kobo) {
            return;
        }

        try {
            DB::transaction(function () use ($user, $debtor, $amountKobo) {
                DebtorPayment::create([
                    'debtor_id' => $debtor->id,
                    'user_id' => $user->id,
                    'amount_kobo' => $amountKobo,
                    'paid_at' => now(),
                    'method' => 'wallet',
                    'note' => 'Auto-matched via DAILI payment reference '.$debtor->reference_code,
                ]);

                LedgerEntry::create([
                    'user_id' => $user->id,
                    'type' => 'sale',
                    'label' => 'Credit payment: '.$debtor->name,
                    'amount_kobo' => $amountKobo,
                    'category' => 'credit',
                    'entry_date' => now(),
                    'note' => 'Auto-settled via payment reference '.$debtor->reference_code,
                ]);

                $debtor->decrement('balance_kobo', $amountKobo);
                if ($debtor->balance_kobo <= 0) {
                    $debtor->update(['status' => 'settled', 'settled_at' => now()]);
                }

                app(NotifierService::class)->notifyOnce(
                    $user,
                    'debt_paid_auto',
                    'Debt settled: '.$debtor->name,
                    'We matched a deposit of N'.number_format($amountKobo / 100, 2)
                        .' against the outstanding balance for '.$debtor->name
                        .' ('.$debtor->reference_code.').',
                    ['debtor_id' => $debtor->id, 'debtor_ref' => $debtor->reference_code]
                );
            });
        } catch (\Throwable $e) {
            Log::warning('Debtor auto-pay failed for user '.$user->id.': '.$e->getMessage());
        }
    }

    // ── Manual save ───────────────────────────────────────────

    public function manualSave(User $user, int $amountKobo, ?string $goalId = null): Transaction
    {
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
                'user_id' => $user->id,
                'goal_id' => $goalId,
                'type' => 'save',
                'amount_kobo' => $amountKobo,
                'status' => 'completed',
                'reference' => Transaction::generateReference(),
                'provider' => 'internal',
                'description' => $goal ? "Saved toward {$goal->name}" : 'Manual save',
            ]);

            $this->streakService->recordSave($user);

            return $tx;
        });
    }

    // ── Auto-save (called by cron job) ────────────────────────

    public function runAutoSave(AutoSaveConfig $config): ?Transaction
    {
        $user = $config->user;
        $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->first();

        if (! $wallet || $wallet->available_balance_kobo < $config->daily_amount_kobo) {
            Log::info("Auto-save skipped for user {$user->id}: insufficient balance");

            // TODO: dispatch InsufficientBalanceNotification
            return null;
        }

        $tx = $this->manualSave($user, $config->daily_amount_kobo, $config->goal_id);

        $config->update([
            'last_run_at' => now(),
            'next_run_at' => match ($config->frequency ?? 'daily') {
                'weekly' => now()->addWeek()->setHour(7)->setMinute(0)->setSecond(0),
                'monthly' => now()->addMonth()->setHour(7)->setMinute(0)->setSecond(0),
                default => now()->addDay()->setHour(7)->setMinute(0)->setSecond(0),
            },
        ]);

        return $tx;
    }

    // ── Withdrawal ────────────────────────────────────────────

    public function initiateWithdrawal(User $user, int $amountKobo, array $bankDetails): Transaction
    {
        $this->assertKycVerified($user);

        $account = $this->onboarding->ensureDepositAccount($user);

        // Server-side name enquiry: never trust the client-supplied name.
        $bankDetails = $this->resolveBeneficiary($bankDetails);

        return DB::transaction(function () use ($user, $amountKobo, $bankDetails, $account) {
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            $this->assertSufficientAvailableBalance($wallet, $amountKobo);

            if (empty($account->provider_account_id) || AnchorOnboardingService::isLocalDevAccount($account)) {
                throw new \DomainException('Your payment account is not ready yet. Please complete verification or try again shortly.');
            }

            // Reserve the funds immediately so a pending withdrawal cannot be
            // spent twice. The reservation is released if the provider fails.
            $wallet->decrement('total_balance_kobo', $amountKobo);

            $reference = Transaction::generateReference();

            $tx = Transaction::create([
                'user_id' => $user->id,
                'type' => 'withdrawal',
                'amount_kobo' => $amountKobo,
                'status' => 'pending',
                'reference' => $reference,
                'provider' => 'anchor',
                'description' => 'Withdrawal to '.($bankDetails['account_name'] ?? 'your account'),
                'metadata' => array_merge($bankDetails, [
                    'provider_account_id' => $account->provider_account_id,
                ]),
                'idempotency_key' => 'withdrawal:'.$user->id.':'.$reference,
            ]);

            try {
                $result = $this->paymentManager->driver('anchor')->initiateTransfer([
                    ...$bankDetails,
                    'provider_account_id' => $account->provider_account_id,
                    'amount_kobo' => $amountKobo,
                    'reference' => $tx->reference,
                ]);

                if (($result['status'] ?? null) === 'failed') {
                    throw new \DomainException('The bank transfer was declined. Please try again.');
                }

                DB::table('transactions')
                    ->where('id', $tx->id)
                    ->update(['provider_reference' => $result['provider_reference']]);
            } catch (\Throwable $e) {
                $wallet->increment('total_balance_kobo', $amountKobo);
                DB::table('transactions')->where('id', $tx->id)->update(['status' => 'failed']);
                throw $e;
            }

            return $tx->fresh();
        });
    }

    public function withdrawFromGoal(User $user, int $amountKobo, string $goalId, array $bankDetails, string $purpose, bool $termsAccepted): Transaction
    {
        $this->assertKycVerified($user);

        $account = $this->onboarding->ensureDepositAccount($user);

        // Server-side name enquiry: never trust the client-supplied name.
        $resolvedBank = $this->resolveBeneficiary($bankDetails);

        return DB::transaction(function () use ($user, $amountKobo, $goalId, $resolvedBank, $purpose, $termsAccepted, $account) {
            $goal = SavingsGoal::where('id', $goalId)
                ->where('user_id', $user->id)
                ->where('status', 'active')
                ->lockForUpdate()
                ->firstOrFail();

            // Check lock status
            if ($goal->isHardLocked() && ! $goal->isLockExpired()) {
                if (! $goal->terms_accepted && ! $termsAccepted) {
                    throw new \DomainException('Accept terms and conditions to withdraw early from hard-locked goal.');
                }
                if (! $goal->terms_accepted && $termsAccepted) {
                    $goal->acceptTerms();
                }
            }

            // Verify sufficient funds in goal
            if ($goal->saved_amount_kobo < $amountKobo) {
                throw new \DomainException('Insufficient funds in goal.');
            }

            if (empty($account->provider_account_id) || AnchorOnboardingService::isLocalDevAccount($account)) {
                throw new \DomainException('Your payment account is not ready yet. Please complete verification or try again shortly.');
            }

            // Calculate fee
            $feeKobo = $goal->calculateWithdrawalFee($amountKobo);
            $finalAmountKobo = $amountKobo - $feeKobo;

            // Deduct from goal
            $goal->decrement('saved_amount_kobo', $amountKobo);

            // Goal money lives in the wallet's saved bucket. Reclassify it out of
            // savings and reserve the banked amount immediately so it cannot be
            // spent twice while the transfer is pending.
            $wallet = Wallet::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            $wallet->decrement('saved_amount_kobo', $amountKobo);
            $wallet->decrement('total_balance_kobo', $finalAmountKobo);
            if ($feeKobo > 0) {
                $wallet->decrement('total_balance_kobo', $feeKobo);
            }

            // Check if goal completed
            if ($goal->saved_amount_kobo <= 0 && $goal->target_amount_kobo > $goal->saved_amount_kobo) {
                $goal->update(['status' => 'active']);
            }

            // Create unsave transaction (fee is kept as internal)
            Transaction::create([
                'user_id' => $user->id,
                'goal_id' => $goalId,
                'type' => 'unsave',
                'amount_kobo' => $amountKobo,
                'status' => 'completed',
                'reference' => Transaction::generateReference(),
                'provider' => 'internal',
                'description' => "Unsave from {$goal->name}".($feeKobo > 0 ? ' (₦'.($feeKobo / 100).' fee)' : ''),
            ]);

            $reference = Transaction::generateReference();

            $withdrawalTx = Transaction::create([
                'user_id' => $user->id,
                'goal_id' => $goalId,
                'type' => 'withdrawal',
                'amount_kobo' => $finalAmountKobo,
                'status' => 'pending',
                'reference' => $reference,
                'provider' => 'anchor',
                'description' => "Withdrawal from {$goal->name}".($feeKobo > 0 ? ' (fee: ₦'.($feeKobo / 100).')' : ''),
                'metadata' => array_merge($resolvedBank, [
                    'purpose' => $purpose,
                    'provider_account_id' => $account->provider_account_id,
                    'gross_amount_kobo' => $amountKobo,
                    'fee_kobo' => $feeKobo,
                ]),
                'idempotency_key' => 'goal-withdrawal:'.$user->id.':'.$reference,
            ]);

            try {
                $result = $this->paymentManager->driver('anchor')->initiateTransfer([
                    ...$resolvedBank,
                    'provider_account_id' => $account->provider_account_id,
                    'amount_kobo' => $finalAmountKobo,
                    'reference' => $reference,
                ]);

                if (($result['status'] ?? null) === 'failed') {
                    throw new \DomainException('The bank transfer was declined. Please try again.');
                }

                DB::table('transactions')
                    ->where('id', $withdrawalTx->id)
                    ->update(['provider_reference' => $result['provider_reference']]);

            } catch (\Throwable $e) {
                // Re-throw inside the transaction so every balance change above
                // is rolled back atomically.
                throw $e;
            }

            return $withdrawalTx->fresh();
        });
    }

    public function confirmWithdrawal(Transaction $tx): void
    {
        // Funds were reserved when the withdrawal was initiated.
        DB::table('transactions')
            ->where('id', $tx->id)
            ->where('status', 'pending')
            ->update(['status' => 'completed']);
    }

    public function failWithdrawal(Transaction $tx, ?string $reason = null): void
    {
        DB::transaction(function () use ($tx, $reason) {
            $tx = Transaction::where('id', $tx->id)->lockForUpdate()->first();

            if (! $tx || $tx->status !== 'pending') {
                return;
            }

            $wallet = Wallet::where('user_id', $tx->user_id)->lockForUpdate()->first();

            if ($wallet) {
                $wallet->increment('total_balance_kobo', $tx->amount_kobo);

                $metadata = $tx->metadata ?? [];
                $isGoalWithdrawal = ! empty($tx->goal_id);

                if ($isGoalWithdrawal) {
                    $grossKobo = (int) ($metadata['gross_amount_kobo'] ?? $tx->amount_kobo);
                    $feeKobo = (int) ($metadata['fee_kobo'] ?? 0);

                    $wallet->increment('saved_amount_kobo', $grossKobo);
                    if ($feeKobo > 0) {
                        $wallet->increment('total_balance_kobo', $feeKobo);
                    }

                    SavingsGoal::where('id', $tx->goal_id)
                        ->increment('saved_amount_kobo', $grossKobo);
                }
            }

            DB::table('transactions')->where('id', $tx->id)->update([
                'status' => 'failed',
                'metadata' => json_encode(array_merge($tx->metadata ?? [], [
                    'failure_reason' => $reason,
                ])),
            ]);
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

    private function calculateStandardWithdrawalFee(int $amountKobo): int
    {
        return app(FeeService::class)->feeKobo($amountKobo, FeeService::STANDARD_WITHDRAWAL);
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

                // Standard withdrawal fee applies to general savings outflows.
                $feeKobo = $this->calculateStandardWithdrawalFee($amountKobo);
                $finalAmountKobo = $amountKobo - $feeKobo;

                $wallet->decrement('saved_amount_kobo', $amountKobo);
                if ($feeKobo > 0) {
                    $wallet->decrement('total_balance_kobo', $feeKobo);
                }

                $tx = Transaction::create([
                    'user_id' => $user->id,
                    'type' => 'transfer',
                    'amount_kobo' => $finalAmountKobo,
                    'status' => 'completed',
                    'reference' => Transaction::generateReference(),
                    'description' => 'Internal transfer: Saved to Available'.($feeKobo > 0 ? ' (fee: ₦'.($feeKobo / 100).')' : ''),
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
                $wallet->decrement('saved_amount_kobo', $amountKobo);
                if ($feeKobo > 0) {
                    $wallet->decrement('total_balance_kobo', $feeKobo);
                }

                $tx = Transaction::create([
                    'user_id' => $user->id,
                    'goal_id' => $goalId,
                    'type' => 'transfer',
                    'amount_kobo' => $finalAmountKobo,
                    'status' => 'completed',
                    'reference' => Transaction::generateReference(),
                    'description' => "Goal '{$goal->name}' to Available",
                ]);
            }

            return $tx;
        });
    }

    // ── Internal P2P send (savings → user, wallet → user) ──────────────

    /**
     * Instant internal transfer to another Daili user. Money moves from the
     * sender's wallet straight into the recipient's available balance — no bank
     * rails. Supports wallet (available), general savings and savings-goal
     * sources; goal withdrawals carry the applicable lock fee (standard 1%,
     * soft 1.5%, hard 5% early-withdrawal when not expired/accepted); general
     * savings outflows carry the standard 1% fee.
     */
    public function sendToUser(User $from, User $to, int $amountKobo, string $source, ?string $goalId = null): Transaction
    {
        $this->assertKycVerified($from);

        $senderAccount = $this->onboarding->ensureDepositAccount($from);

        $recipientAccount = null;
        if ($to->kyc_status === 'verified') {
            try {
                $recipientAccount = $this->onboarding->ensureDepositAccount($to);
            } catch (\Throwable $e) {
                Log::warning('Recipient Anchor account unavailable; using internal rail', [
                    'user_id' => $to->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $useBookTransfer = $recipientAccount !== null
            && ! empty($senderAccount->provider_account_id)
            && ! empty($recipientAccount->provider_account_id)
            && ! AnchorOnboardingService::isLocalDevAccount($senderAccount)
            && ! AnchorOnboardingService::isLocalDevAccount($recipientAccount);

        return DB::transaction(function () use ($from, $to, $amountKobo, $source, $goalId, $senderAccount, $recipientAccount, $useBookTransfer) {
            $wallet = Wallet::where('user_id', $from->id)->lockForUpdate()->firstOrFail();

            $recipientWallet = Wallet::where('user_id', $to->id)->lockForUpdate()->first();
            if (! $recipientWallet) {
                $recipientWallet = Wallet::create([
                    'user_id' => $to->id,
                    'total_balance_kobo' => 0,
                    'saved_amount_kobo' => 0,
                ]);
            }

            $feeKobo = 0;

            if ($source === 'saved') {
                if ($wallet->saved_amount_kobo < $amountKobo) {
                    throw new \DomainException('Insufficient saved funds.');
                }
                // Standard withdrawal fee applies to general savings outflows.
                $feeKobo = $this->calculateStandardWithdrawalFee($amountKobo);
                $wallet->decrement('saved_amount_kobo', $amountKobo);
                $wallet->decrement('total_balance_kobo', $amountKobo);
            } elseif ($source === 'goal') {
                if (! $goalId) {
                    throw new \DomainException('Goal ID is required to send from a goal.');
                }

                $goal = SavingsGoal::where('id', $goalId)
                    ->where('user_id', $from->id)
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($goal->saved_amount_kobo < $amountKobo) {
                    throw new \DomainException('Insufficient funds in goal.');
                }

                // Applicable lock fee (standard 1% / soft 1.5% / hard 5% early-withdrawal).
                $feeKobo = $goal->calculateWithdrawalFee($amountKobo);

                $goal->decrement('saved_amount_kobo', $amountKobo);
                $wallet->decrement('saved_amount_kobo', $amountKobo);
                $wallet->decrement('total_balance_kobo', $amountKobo);
            } else { // wallet (available)
                if ($wallet->available_balance_kobo < $amountKobo) {
                    throw new \DomainException('Insufficient available balance.');
                }
                $wallet->decrement('total_balance_kobo', $amountKobo);
            }

            if ($useBookTransfer && (string) config('services.anchor.platform_account_id', '') === '') {
                Log::warning('P2P fee waived: platform account is not configured', [
                    'user_id' => $from->id,
                    'amount_kobo' => $amountKobo,
                ]);
                $feeKobo = 0;
            }

            $finalAmountKobo = $amountKobo - $feeKobo;

            $recipientName = $to->full_name ?: ($to->phone ?: $to->email);
            $senderName = $from->full_name ?: ($from->phone ?: $from->email);

            $provider = $useBookTransfer ? 'anchor' : 'internal';
            $transferReference = Transaction::generateReference();
            $initialStatus = $useBookTransfer ? 'pending' : 'completed';

            $inTx = Transaction::create([
                'user_id' => $to->id,
                'type' => 'deposit',
                'amount_kobo' => $finalAmountKobo,
                'status' => $initialStatus,
                'reference' => Transaction::generateReference(),
                'provider' => $provider,
                'description' => 'Received from '.$senderName,
                'metadata' => [
                    'rail' => $useBookTransfer ? 'book_transfer' : 'internal',
                    'source_user_id' => $from->id,
                    'sender_transfer_reference' => $transferReference,
                ],
            ]);

            $outTx = Transaction::create([
                'user_id' => $from->id,
                'goal_id' => $source === 'goal' ? $goalId : null,
                'type' => 'transfer',
                'amount_kobo' => $finalAmountKobo,
                'status' => $initialStatus,
                'reference' => $transferReference,
                'provider' => $provider,
                'description' => $source === 'wallet'
                    ? "Sent to {$recipientName}"
                    : "Sent from savings to {$recipientName}".($feeKobo > 0 ? ' (fee: ₦'.($feeKobo / 100).')' : ''),
                'metadata' => [
                    'rail' => $useBookTransfer ? 'book_transfer' : 'internal',
                    'destination_user_id' => $to->id,
                    'recipient_transaction_id' => $inTx->id,
                    'source' => $source,
                    'goal_id' => $source === 'goal' ? $goalId : null,
                    'amount_kobo' => $amountKobo,
                    'fee_kobo' => $feeKobo,
                    'source_account_id' => $senderAccount->provider_account_id,
                ],
                'idempotency_key' => 'p2p:'.$from->id.':'.$transferReference,
            ]);

            if (! $useBookTransfer) {
                $recipientWallet->increment('total_balance_kobo', $finalAmountKobo);

                return $outTx;
            }

            $result = $this->paymentManager->driver('anchor')->initiateBookTransfer([
                'source_account_id' => $senderAccount->provider_account_id,
                'destination_account_id' => $recipientAccount->provider_account_id,
                'amount_kobo' => $finalAmountKobo,
                'reference' => $transferReference,
                'description' => 'DAILI transfer to '.$recipientName,
            ]);

            $providerStatus = (string) ($result['status'] ?? 'pending');
            $providerReference = $result['provider_reference'] ?? null;

            if ($providerStatus === 'failed') {
                throw new \DomainException('The internal transfer could not be completed.');
            }

            if (! empty($providerReference)) {
                DB::table('transactions')->whereIn('id', [$outTx->id, $inTx->id])->update([
                    'provider_reference' => $providerReference,
                ]);
            }

            if ($providerStatus === 'success') {
                DB::table('transactions')->whereIn('id', [$outTx->id, $inTx->id])->update([
                    'status' => 'completed',
                ]);

                $recipientWallet->increment('total_balance_kobo', $finalAmountKobo);

                try {
                    $this->collectP2pFee($from, (string) $senderAccount->provider_account_id, $feeKobo, $transferReference);
                } catch (\Throwable $e) {
                    Log::warning('P2P transfer completed but fee collection failed', [
                        'user_id' => $from->id,
                        'reference' => $transferReference,
                        'fee_kobo' => $feeKobo,
                        'error' => $e->getMessage(),
                    ]);
                }
            } else {
                Log::info('P2P BookTransfer awaiting webhook confirmation', [
                    'user_id' => $from->id,
                    'reference' => $transferReference,
                    'provider_reference' => $providerReference,
                ]);
            }

            return $outTx->fresh() ?? $outTx;
        });
    }

    public function confirmP2pTransfer(Transaction $outTx, ?string $providerReference = null): void
    {
        $feeKobo = 0;
        $senderId = null;
        $sourceAccountId = '';
        $reference = $outTx->reference;

        DB::transaction(function () use ($outTx, $providerReference, &$feeKobo, &$senderId, &$sourceAccountId, &$reference) {
            $out = DB::table('transactions')->where('id', $outTx->id)->lockForUpdate()->first();

            if (! $out || $out->status !== 'pending') {
                return;
            }

            $metadata = json_decode((string) ($out->metadata ?? '{}'), true) ?: [];
            $recipientTxId = (string) ($metadata['recipient_transaction_id'] ?? '');

            if ($recipientTxId === '') {
                Log::warning('P2P confirmation missing recipient transaction', ['transaction_id' => $out->id]);

                return;
            }

            $recipientTx = DB::table('transactions')->where('id', $recipientTxId)->lockForUpdate()->first();

            if (! $recipientTx) {
                Log::warning('P2P confirmation could not find recipient transaction', [
                    'transaction_id' => $out->id,
                    'recipient_transaction_id' => $recipientTxId,
                ]);

                return;
            }

            $recipientWallet = Wallet::where('user_id', $recipientTx->user_id)->lockForUpdate()->first();

            if (! $recipientWallet) {
                $recipientWallet = Wallet::create([
                    'user_id' => $recipientTx->user_id,
                    'total_balance_kobo' => 0,
                    'saved_amount_kobo' => 0,
                ]);
            }

            if ($recipientTx->status !== 'completed') {
                $recipientWallet->increment('total_balance_kobo', (int) $recipientTx->amount_kobo);
            }

            $updates = ['status' => 'completed'];

            if (! empty($providerReference)) {
                $updates['provider_reference'] = $providerReference;
            }

            DB::table('transactions')->whereIn('id', [$out->id, $recipientTx->id])->update($updates);

            $feeKobo = (int) ($metadata['fee_kobo'] ?? 0);
            $senderId = (string) $out->user_id;
            $sourceAccountId = (string) ($metadata['source_account_id'] ?? '');
            $reference = (string) $out->reference;
        });

        if ($feeKobo > 0 && $senderId !== null) {
            $sender = User::find($senderId);

            if ($sender) {
                try {
                    $this->collectP2pFee($sender, $sourceAccountId, $feeKobo, $reference);
                } catch (\Throwable $e) {
                    Log::warning('P2P confirmed but fee collection failed', [
                        'user_id' => $senderId,
                        'reference' => $reference,
                        'fee_kobo' => $feeKobo,
                        'error' => $e->getMessage(),
                    ]);
                }
            }
        }
    }

    public function failP2pTransfer(Transaction $outTx, string $reason = ''): void
    {
        DB::transaction(function () use ($outTx, $reason) {
            $out = DB::table('transactions')->where('id', $outTx->id)->lockForUpdate()->first();

            if (! $out || in_array($out->status, ['failed', 'reversed'], true)) {
                return;
            }

            $metadata = json_decode((string) ($out->metadata ?? '{}'), true) ?: [];
            $recipientTxId = (string) ($metadata['recipient_transaction_id'] ?? '');
            $source = (string) ($metadata['source'] ?? 'wallet');
            $goalId = $metadata['goal_id'] ?? null;
            $amountKobo = (int) ($metadata['amount_kobo'] ?? $out->amount_kobo);
            $wasCompleted = $out->status === 'completed';

            if ($recipientTxId !== '') {
                $recipientTx = DB::table('transactions')->where('id', $recipientTxId)->lockForUpdate()->first();

                if ($recipientTx) {
                    if ($wasCompleted && $recipientTx->status === 'completed') {
                        $recipientWallet = Wallet::where('user_id', $recipientTx->user_id)->lockForUpdate()->first();

                        if ($recipientWallet) {
                            $recipientWallet->decrement('total_balance_kobo', (int) $recipientTx->amount_kobo);
                        }

                        DB::table('transactions')->where('id', $recipientTx->id)->update([
                            'status' => 'reversed',
                            'reversal_reason' => $reason,
                        ]);
                    } else {
                        DB::table('transactions')->where('id', $recipientTx->id)->update([
                            'status' => 'failed',
                            'reversal_reason' => $reason,
                        ]);
                    }
                }
            }

            $wallet = Wallet::where('user_id', $out->user_id)->lockForUpdate()->first();

            if ($wallet) {
                $wallet->increment('total_balance_kobo', $amountKobo);

                if (in_array($source, ['saved', 'goal'], true)) {
                    $wallet->increment('saved_amount_kobo', $amountKobo);
                }
            }

            if ($source === 'goal' && $goalId) {
                SavingsGoal::where('id', $goalId)->increment('saved_amount_kobo', $amountKobo);
            }

            $newStatus = $wasCompleted ? 'reversed' : 'failed';

            DB::table('transactions')->where('id', $out->id)->update([
                'status' => $newStatus,
                'reversal_reason' => $reason,
            ]);

            Transaction::create([
                'user_id' => $out->user_id,
                'goal_id' => $source === 'goal' ? $goalId : null,
                'type' => 'reversal',
                'amount_kobo' => $amountKobo,
                'status' => 'completed',
                'reference' => Transaction::generateReference(),
                'provider' => 'anchor',
                'description' => 'P2P transfer reversed',
                'metadata' => [
                    'rail' => 'book_transfer',
                    'original_reference' => $out->reference,
                    'original_transaction_id' => $out->id,
                    'source' => $source,
                ],
                'reversal_of_id' => $out->id,
                'reversal_reason' => $reason,
            ]);
        });
    }

    private function collectP2pFee(User $from, string $sourceAccountId, int $feeKobo, string $reference): void
    {
        if ($feeKobo <= 0) {
            return;
        }

        $platformAccountId = (string) config('services.anchor.platform_account_id', '');

        if ($platformAccountId === '') {
            Log::warning('P2P fee retained in sender Anchor account: platform account is not configured', [
                'user_id' => $from->id,
                'fee_kobo' => $feeKobo,
                'reference' => $reference,
            ]);

            return;
        }

        if ($sourceAccountId === '') {
            Log::warning('P2P fee could not be collected: source account is missing', [
                'user_id' => $from->id,
                'fee_kobo' => $feeKobo,
                'reference' => $reference,
            ]);

            return;
        }

        $result = $this->paymentManager->driver('anchor')->initiateBookTransfer([
            'source_account_id' => $sourceAccountId,
            'destination_account_id' => $platformAccountId,
            'amount_kobo' => $feeKobo,
            'reference' => $reference.'-FEE',
            'description' => 'DAILI transfer fee',
        ]);

        if (($result['status'] ?? null) !== 'success') {
            Log::warning('P2P fee collection is pending or failed', [
                'user_id' => $from->id,
                'fee_kobo' => $feeKobo,
                'reference' => $reference,
                'status' => $result['status'] ?? null,
            ]);
        }
    }

    // ── Anchor bank & beneficiary helpers ───────────────────

    public function listBanks(): array
    {
        return $this->paymentManager->driver()->getBanks();
    }

    public function resolveAccount(User $user, string $accountNumber, string $bankCode, bool $saveBeneficiary = false): array
    {
        $resolved = $this->paymentManager->driver()->resolveAccount($accountNumber, $bankCode);

        if ($saveBeneficiary && ! empty($resolved['account_name'])) {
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
        } catch (\Throwable $e) {
            throw new \DomainException(
                'We could not verify that bank account. Please confirm the account number and bank.',
                422,
                $e
            );
        }
    }
}
