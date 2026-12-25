<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
        if (! $this->last_saved_date) {
            return $this->current_streak > 0;
        }

        return ! $this->last_saved_date->isToday() && $this->current_streak > 0;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
