<?php

// ============================================================
// app/Models/Wallet.php
// ============================================================

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Wallet extends Model
{
    use HasUuids;

    protected $fillable = ['user_id', 'total_balance_kobo', 'saved_amount_kobo'];

    protected $casts = [
        'total_balance_kobo' => 'integer',
        'saved_amount_kobo' => 'integer',
    ];

    // Available balance is ALWAYS computed — never stored
    public function getAvailableBalanceKoboAttribute(): int
    {
        return $this->total_balance_kobo - $this->saved_amount_kobo;
    }

    // Convenience helpers returning Naira (float)
    public function getTotalBalanceAttribute(): float
    {
        return $this->total_balance_kobo / 100;
    }

    public function getSavedAmountAttribute(): float
    {
        return $this->saved_amount_kobo / 100;
    }

    public function getAvailableBalanceAttribute(): float
    {
        return $this->available_balance_kobo / 100;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
