<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

class BusinessMembershipLocation extends Pivot
{
    use HasUuids;

    protected $table = 'business_membership_locations';

    protected $fillable = ['membership_id', 'location_id'];

    public function membership(): BelongsTo
    {
        return $this->belongsTo(BusinessMembership::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(BusinessLocation::class, 'location_id');
    }
}
