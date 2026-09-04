<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class LevyIncident extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'amount_kobo', 'demander', 'location', 'is_anonymous', 'incident_at',
    ];

    protected $casts = [
        'amount_kobo'  => 'integer',
        'is_anonymous' => 'boolean',
        'incident_at'  => 'datetime',
    ];

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
