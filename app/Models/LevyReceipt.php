<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class LevyReceipt extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'reference_code', 'verification_hash', 'amount_kobo', 'demander', 'location', 'paid_at',
    ];

    protected $casts = [
        'amount_kobo' => 'integer',
        'paid_at'     => 'datetime',
    ];

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
