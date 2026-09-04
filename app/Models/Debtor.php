<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Debtor extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'name', 'phone', 'items', 'reference_code', 'amount_kobo', 'balance_kobo', 'due_date',
        'status', 'settled_at', 'reminder_count', 'last_reminded_at',
    ];

    protected $casts = [
        'amount_kobo'     => 'integer',
        'balance_kobo'    => 'integer',
        'due_date'        => 'date',
        'settled_at'      => 'datetime',
        'reminder_count'  => 'integer',
        'last_reminded_at'=> 'datetime',
    ];

    public function getAmountAttribute(): float
    {
        return $this->amount_kobo / 100;
    }

    public function getBalanceAttribute(): float
    {
        return $this->balance_kobo / 100;
    }

    public function isOverdue(): bool
    {
        return $this->status === 'active' && $this->due_date && $this->due_date->lt(today());
    }

    public function payments(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(DebtorPayment::class);
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
