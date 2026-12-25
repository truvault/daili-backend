<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BusinessMembership extends Model
{
    use HasUuids;

    protected $fillable = [
        'business_id', 'user_id', 'role', 'status', 'invited_by', 'joined_at',
    ];

    protected $casts = [
        'joined_at' => 'datetime',
    ];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }

    public function locationLinks(): HasMany
    {
        return $this->hasMany(BusinessMembershipLocation::class, 'membership_id');
    }

    public function locations(): BelongsToMany
    {
        return $this->belongsToMany(
            BusinessLocation::class,
            'business_membership_locations',
            'membership_id',
            'location_id',
        )->using(BusinessMembershipLocation::class)->withTimestamps();
    }

    public function permissionOverrides(): HasMany
    {
        return $this->hasMany(MembershipPermission::class, 'membership_id');
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }
}
