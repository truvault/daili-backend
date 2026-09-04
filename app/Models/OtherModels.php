<?php namespace App\Models;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

// ── SavingsGoal ───────────────────────────────────────────────
class SavingsGoal extends Model
{
    use HasUuids, SoftDeletes;

    protected $fillable = [
        'user_id', 'name', 'target_amount_kobo', 'saved_amount_kobo',
        'deadline', 'status', 'completed_at',
    ];

    protected $casts = [
        'target_amount_kobo' => 'integer',
        'saved_amount_kobo'  => 'integer',
        'deadline'           => 'date',
        'completed_at'       => 'datetime',
    ];

    public function getProgressPercentageAttribute(): float
    {
        if ($this->target_amount_kobo === 0) return 0;
        return min(100, round(($this->saved_amount_kobo / $this->target_amount_kobo) * 100, 1));
    }

    public function getRemainingKoboAttribute(): int
    {
        return max(0, $this->target_amount_kobo - $this->saved_amount_kobo);
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

// ── Streak ────────────────────────────────────────────────────
class Streak extends Model
{
    use HasUuids;

    protected $fillable = ['user_id', 'current_streak', 'longest_streak', 'last_saved_date'];

    protected $casts = ['last_saved_date' => 'date'];

    public function hasSavedToday(): bool
    {
        return $this->last_saved_date?->isToday() ?? false;
    }

    public function isAtRisk(): bool
    {
        // At risk if last save was yesterday or before
        if (!$this->last_saved_date) return $this->current_streak > 0;
        return !$this->last_saved_date->isToday() && $this->current_streak > 0;
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

// ── AutoSaveConfig ────────────────────────────────────────────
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

// ── VirtualAccount ────────────────────────────────────────────
class VirtualAccount extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'provider', 'account_number', 'account_name',
        'bank_name', 'bank_code', 'provider_reference', 'is_active',
    ];

    protected $casts = ['is_active' => 'boolean'];

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
