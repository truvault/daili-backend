<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'goal_id', 'type', 'amount_kobo', 'status',
        'reference', 'provider_reference', 'provider', 'description', 'metadata',
    ];

    protected $casts = [
        'amount_kobo' => 'integer',
        'metadata'    => 'array',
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

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function goal(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(SavingsGoal::class, 'goal_id');
    }

    public static function generateReference(): string
    {
        return 'DAI-' . strtoupper(substr(md5(uniqid()), 0, 12));
    }
}
