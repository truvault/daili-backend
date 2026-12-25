<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LevyReceipt extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'business_id', 'location_id', 'recorded_by_user_id',
        'reference_code', 'verification_hash', 'amount_kobo', 'demander', 'location', 'paid_at',
    ];

    protected $casts = [
        'amount_kobo' => 'integer',
        'paid_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
