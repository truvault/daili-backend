<?php

namespace App\Models;

use App\Services\FeeService;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class SavingsGoal extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'user_id', 'name', 'target_amount_kobo', 'saved_amount_kobo',
        'deadline', 'status', 'completed_at',
        'lock_type', 'locked_at', 'lock_end_date', 'terms_accepted', 'terms_accepted_at',
    ];

    protected $casts = [
        'target_amount_kobo' => 'integer',
        'saved_amount_kobo' => 'integer',
        'deadline' => 'date',
        'completed_at' => 'datetime',
        'locked_at' => 'datetime',
        'lock_end_date' => 'date',
        'terms_accepted' => 'boolean',
        'terms_accepted_at' => 'datetime',
    ];

    const SOFT_LOCK_FEE_PERCENT = 1.5;

    const HARD_LOCK_EARLY_WITHDRAWAL_FEE_PERCENT = 5;

    const STANDARD_WITHDRAWAL_FEE_PERCENT = 1;

    public function getProgressPercentageAttribute(): float
    {
        if ($this->target_amount_kobo === 0) {
            return 0;
        }

        return min(100, round(($this->saved_amount_kobo / $this->target_amount_kobo) * 100, 1));
    }

    public function getRemainingKoboAttribute(): int
    {
        return max(0, $this->target_amount_kobo - $this->saved_amount_kobo);
    }

    public function isLocked(): bool
    {
        return $this->isSoftLocked() || $this->isHardLocked();
    }

    public function isSoftLocked(): bool
    {
        return $this->lock_type === 'soft' && $this->saved_amount_kobo > 0;
    }

    public function isHardLocked(): bool
    {
        if ($this->lock_type !== 'hard') {
            return false;
        }
        if ($this->isLockExpired()) {
            return false;
        }

        return $this->saved_amount_kobo > 0;
    }

    public function isLockExpired(): bool
    {
        if (! $this->lock_end_date) {
            return $this->deadline && now()->gte($this->deadline);
        }

        return now()->gte($this->lock_end_date);
    }

    public function canWithdrawEarly(): bool
    {
        if (! $this->isHardLocked()) {
            return true;
        }

        return $this->isLockExpired() || $this->terms_accepted;
    }

    public function getWithdrawalFeePercentage(): float
    {
        $fees = app(FeeService::class);

        if ($this->isHardLocked() && ! $this->isLockExpired() && ! $this->terms_accepted) {
            return $fees->hardLockEarlyWithdrawalPercent();
        }
        if ($this->isSoftLocked()) {
            return $fees->softLockWithdrawalPercent();
        }

        return $fees->standardWithdrawalPercent();
    }

    public function calculateWithdrawalFee(int $amountKobo): int
    {
        return (int) (($amountKobo * $this->getWithdrawalFeePercentage()) / 100);
    }

    public function acceptTerms(): void
    {
        $this->update([
            'terms_accepted' => true,
            'terms_accepted_at' => now(),
        ]);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }
}
