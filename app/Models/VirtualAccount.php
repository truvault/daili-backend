<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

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