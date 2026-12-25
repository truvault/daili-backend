<?php

namespace App\Services\Tenancy;

use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\BusinessMembershipLocation;
use App\Models\User;
use App\Models\UserContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BusinessProvisioningService
{
    public function ensureForUser(User $user): ?Business
    {
        $existing = $user->memberships()
            ->where('status', 'active')
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->first();

        if ($existing) {
            return Business::find($existing->business_id);
        }

        return DB::transaction(function () use ($user) {
            $profile = $user->businessProfile()->first();
            $name = $profile?->business_name
                ?: trim((string) ($user->full_name ?: 'My'))."'s Business";

            $business = Business::create([
                'owner_user_id' => $user->id,
                'name' => mb_substr($name, 0, 120),
                'slug' => $this->uniqueSlug($name),
                'business_type' => $profile?->business_type,
                'currency' => $profile?->currency ?: 'NGN',
                'timezone' => 'Africa/Lagos',
                'is_active' => true,
            ]);

            $location = BusinessLocation::create([
                'business_id' => $business->id,
                'name' => $profile?->location ?: 'Main Shop',
                'code' => 'MAIN',
                'address' => $profile?->location,
                'is_active' => true,
            ]);

            $membership = BusinessMembership::create([
                'business_id' => $business->id,
                'user_id' => $user->id,
                'role' => 'owner',
                'status' => 'active',
                'joined_at' => now(),
            ]);

            BusinessMembershipLocation::create([
                'membership_id' => $membership->id,
                'location_id' => $location->id,
            ]);

            if ($profile && ! $profile->business_id) {
                $profile->update(['business_id' => $business->id]);
            }

            UserContext::updateOrCreate(
                ['user_id' => $user->id],
                ['active_business_id' => $business->id, 'active_location_id' => $location->id],
            );

            return $business;
        });
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'business';
        $slug = $base;
        $i = 2;

        while (Business::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}
