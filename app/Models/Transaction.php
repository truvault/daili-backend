<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Transaction extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'goal_id', 'type', 'amount_kobo', 'status',
        'reference', 'provider_reference', 'provider', 'description', 'metadata',
        'reversal_of_id', 'reversal_reason', 'idempotency_key',
    ];

    protected $casts = [
        'amount_kobo' => 'integer',
        'metadata' => 'array',
    ];

    // Transactions are immutable — no updates allowed
    public static function booted(): void
    {
        static::updating(function () {
            throw new \RuntimeException('Transactions are immutable. Create a new record instead.');
        });
    }

    public function getAmountAttribute(): float
    {
        return $this->amount_kobo / 100;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function goal(): BelongsTo
    {
        return $this->belongsTo(SavingsGoal::class, 'goal_id');
    }

    public function reversalOf(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reversal_of_id');
    }

    public function reversals(): HasMany
    {
        return $this->hasMany(self::class, 'reversal_of_id');
    }

    public function isReversed(): bool
    {
        return $this->status === 'reversed' || $this->reversals()->exists();
    }

    public static function generateReference(): string
    {
        return 'DAI-'.strtoupper(substr(md5(uniqid()), 0, 12));
    }
}
