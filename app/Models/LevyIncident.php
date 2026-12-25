<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LevyIncident extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'business_id', 'location_id', 'recorded_by_user_id',
        'amount_kobo', 'demander', 'location', 'is_anonymous', 'incident_at',
    ];

    protected $casts = [
        'amount_kobo' => 'integer',
        'is_anonymous' => 'boolean',
        'incident_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
