<?php

namespace App\Support;

use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;

final class TenantPresenter
{
    public static function location(BusinessLocation $location): array
    {
        return [
            'id' => $location->id,
            'business_id' => $location->business_id,
            'name' => $location->name,
            'code' => $location->code,
            'address' => $location->address,
            'phone' => $location->phone,
            'is_active' => $location->is_active,
        ];
    }

    /** @param iterable<BusinessLocation> $locations */
    public static function business(Business $business, BusinessMembership $membership, iterable $locations): array
    {
        return [
            'id' => $business->id,
            'name' => $business->name,
            'slug' => $business->slug,
            'business_type' => $business->business_type,
            'currency' => $business->currency,
            'timezone' => $business->timezone,
            'is_active' => $business->is_active,
            'role' => $membership->role,
            'is_owner' => $membership->role === 'owner',
            'locations' => collect($locations)->map(fn ($l) => self::location($l))->values()->all(),
        ];
    }

    public static function membership(BusinessMembership $membership): array
    {
        return [
            'id' => $membership->id,
            'business_id' => $membership->business_id,
            'user_id' => $membership->user_id,
            'role' => $membership->role,
            'status' => $membership->status,
            'joined_at' => $membership->joined_at?->toDateTimeString(),
            'user' => $membership->user ? [
                'id' => $membership->user->id,
                'full_name' => $membership->user->full_name,
                'email' => $membership->user->email,
                'phone' => $membership->user->phone,
                'avatar_url' => $membership->user->avatar_url,
            ] : null,
            'locations' => $membership->locations->map(fn ($l) => self::location($l))->values()->all(),
        ];
    }
}
