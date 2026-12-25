<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VirtualAccount extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'provider', 'account_number', 'account_name',
        'bank_name', 'bank_code', 'provider_reference', 'provider_account_id',
        'provider_customer_id', 'provider_bank_id', 'provider_status',
        'metadata', 'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'metadata' => 'array',
    ];

    public function isAnchor(): bool
    {
        return $this->provider === 'anchor';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
