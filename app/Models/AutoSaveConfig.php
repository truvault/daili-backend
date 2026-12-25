<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutoSaveConfig extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'goal_id', 'daily_amount_kobo', 'is_active', 'frequency', 'last_run_at', 'next_run_at',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'last_run_at' => 'datetime',
        'next_run_at' => 'datetime',
        'daily_amount_kobo' => 'integer',
    ];

    protected $appends = ['daily_amount'];

    public function getDailyAmountAttribute(): float
    {
        return $this->daily_amount_kobo / 100;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function goal(): BelongsTo
    {
        return $this->belongsTo(SavingsGoal::class, 'goal_id');
    }
}
