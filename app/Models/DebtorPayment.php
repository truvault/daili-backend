<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DebtorPayment extends Model
{
    use HasUuids;

    protected $fillable = [
        'debtor_id', 'user_id', 'business_id', 'location_id', 'recorded_by_user_id',
        'amount_kobo', 'paid_at', 'method', 'note',
    ];

    protected $casts = [
        'amount_kobo' => 'integer',
        'paid_at' => 'datetime',
    ];

    public function debtor(): BelongsTo
    {
        return $this->belongsTo(Debtor::class);
    }
}
