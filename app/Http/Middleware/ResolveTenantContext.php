<?php

namespace App\Http\Middleware;

use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\UserContext;
use App\Services\Tenancy\BusinessProvisioningService;
use App\Services\Tenancy\PermissionService;
use App\Services\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenantContext
{
    public function __construct(
        private PermissionService $permissions,
        private BusinessProvisioningService $provisioning,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return $next($request);
        }

        $context = app(TenantContext::class);
        $context->setUser($user);

        $row = UserContext::firstOrCreate(['user_id' => $user->id]);

        $headerBusiness = $request->header('X-Business-Id');
        $businessId = $headerBusiness ?: $row->active_business_id;

        if (! $businessId) {
            $membership = $user->memberships()->where('status', 'active')->first();
            $businessId = $membership?->business_id;
        }

        if (! $businessId) {
            $business = $this->provisioning->ensureForUser($user);
            if (! $business) {
                return $next($request);
            }

            $row->refresh();
            $businessId = $business->id;
        }

        $membership = $user->membershipFor($businessId);

        if (! $membership) {
            if ($headerBusiness) {
                abort(403, 'You do not have access to this business.');
            }

            $fallback = $user->memberships()->where('status', 'active')->first();
            if (! $fallback) {
                return $next($request);
            }

            $membership = $fallback;
            $businessId = $membership->business_id;
        }

        $business = Business::find($businessId);

        if (! $business || ! $business->is_active) {
            abort(403, 'This business is not available.');
        }

        $isOwner = $membership->role === 'owner';

        $locationIds = $isOwner
            ? BusinessLocation::where('business_id', $business->id)->where('is_active', true)->pluck('id')->all()
            : $membership->locations()->where('is_active', true)->pluck('business_locations.id')->all();

        $permissions = $this->permissions->forMembership($membership);
        $allLocations = strtolower((string) $request->header('X-Location-Id')) === 'all';

        if ($allLocations && ! in_array('reports.consolidated', $permissions, true) && ! $isOwner) {
            abort(403, 'You cannot view all locations.');
        }

        $headerLocation = $request->header('X-Location-Id');
        $location = null;

        if ($headerLocation && ! $allLocations) {
            if (! in_array($headerLocation, $locationIds, true)) {
                abort(403, 'You do not have access to this location.');
            }

            $location = BusinessLocation::where('business_id', $business->id)->find($headerLocation);
        } elseif (! $allLocations) {
            $candidate = $row->active_location_id;
            if ($candidate && in_array($candidate, $locationIds, true)) {
                $location = BusinessLocation::where('business_id', $business->id)->find($candidate);
            } elseif ($locationIds !== []) {
                $location = BusinessLocation::where('business_id', $business->id)->find($locationIds[0]);
            }
        }

        $context->set(
            user: $user,
            business: $business,
            membership: $membership,
            location: $location,
            allLocations: $allLocations,
            permissions: $permissions,
            locationIds: $locationIds,
        );

        if ($row->active_business_id !== $business->id || $row->active_location_id !== $location?->id) {
            $row->update([
                'active_business_id' => $business->id,
                'active_location_id' => $location?->id,
            ]);
        }

        return $next($request);
    }
}
