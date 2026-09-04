<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class AutoSaveConfig extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'goal_id', 'daily_amount_kobo', 'is_active', 'last_run_at', 'next_run_at',
    ];

    protected $casts = [
        'is_active'    => 'boolean',
        'last_run_at'  => 'datetime',
        'next_run_at'  => 'datetime',
        'daily_amount_kobo' => 'integer',
    ];

    public function getDailyAmountAttribute(): float
    {
        return $this->daily_amount_kobo / 100;
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function goal(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(SavingsGoal::class, 'goal_id');
    }
}