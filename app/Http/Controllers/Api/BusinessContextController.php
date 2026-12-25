<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\User;
use App\Models\UserContext;
use App\Services\Tenancy\AuditLogger;
use App\Services\Tenancy\PermissionService;
use App\Services\Tenancy\TenantContext;
use App\Support\Permissions;
use App\Support\TenantPresenter;
use Illuminate\Http\Request;

class BusinessContextController extends Controller
{
    public function __construct(
        private PermissionService $permissions,
        private AuditLogger $audit,
    ) {}

    public function show(Request $request)
    {
        return response()->json($this->payload($request->user()));
    }

    public function switch(Request $request)
    {
        $data = $request->validate([
            'business_id' => 'required|uuid',
            'location_id' => 'nullable',
        ]);

        $user = $request->user();
        $membership = $user->membershipFor($data['business_id']);
        abort_unless($membership, 403, 'You do not have access to this business.');

        $business = Business::findOrFail($data['business_id']);
        abort_unless($business->is_active, 403, 'This business is not available.');

        $locationIds = $this->accessibleLocationIds($membership, $business);
        $requested = $data['location_id'] ?? null;
        $allLocations = is_string($requested) && strtolower($requested) === 'all';

        $permissions = $this->permissions->forMembership($membership);

        if ($allLocations) {
            abort_unless(
                $membership->role === 'owner' || in_array(Permissions::REPORTS_CONSOLIDATED, $permissions, true),
                403,
                'You cannot view all locations.',
            );
        }

        $location = null;

        if (! $allLocations) {
            if ($requested) {
                abort_unless(in_array($requested, $locationIds, true), 403, 'You do not have access to this location.');
                $location = BusinessLocation::where('business_id', $business->id)->find($requested);
            } elseif ($locationIds !== []) {
                $location = BusinessLocation::where('business_id', $business->id)->find($locationIds[0]);
            }
        }

        UserContext::updateOrCreate(
            ['user_id' => $user->id],
            ['active_business_id' => $business->id, 'active_location_id' => $location?->id],
        );

        $this->hydrate($user, $business, $membership, $location, $allLocations, $permissions, $locationIds);

        $this->audit->log('context.switched', $business, null, null, [
            'business_id' => $business->id,
            'location_id' => $location?->id,
            'all_locations' => $allLocations,
        ]);

        return response()->json($this->payload($user));
    }

    private function payload(User $user): array
    {
        $context = $this->tenant();
        $memberships = $user->memberships()
            ->with(['business', 'locations', 'user'])
            ->where('status', 'active')
            ->get()
            ->filter(fn (BusinessMembership $m) => $m->business && $m->business->is_active);

        $businesses = $memberships->map(function (BusinessMembership $membership) {
            $locations = $membership->role === 'owner'
                ? BusinessLocation::where('business_id', $membership->business_id)->where('is_active', true)->get()
                : $membership->locations->where('is_active', true);

            return TenantPresenter::business($membership->business, $membership, $locations);
        })->values();

        $activeMembership = $context->membership();
        $activeBusiness = $context->business();

        $locations = $activeBusiness
            ? BusinessLocation::whereIn('id', $context->locationIds())->orderBy('name')->get()
            : collect();

        return [
            'business' => $activeBusiness && $activeMembership
                ? TenantPresenter::business($activeBusiness, $activeMembership, $locations)
                : null,
            'location' => $context->location() ? TenantPresenter::location($context->location()) : null,
            'all_locations' => $context->allLocations(),
            'role' => $activeMembership?->role,
            'permissions' => $context->permissions(),
            'can_view_consolidated' => $context->canSeeConsolidated(),
            'locations' => $locations->map(fn ($l) => TenantPresenter::location($l))->values(),
            'businesses' => $businesses,
        ];
    }

    private function accessibleLocationIds(BusinessMembership $membership, Business $business): array
    {
        return $membership->role === 'owner'
            ? BusinessLocation::where('business_id', $business->id)->where('is_active', true)->pluck('id')->all()
            : $membership->locations()->where('is_active', true)->pluck('business_locations.id')->all();
    }

    private function hydrate(
        User $user,
        Business $business,
        BusinessMembership $membership,
        ?BusinessLocation $location,
        bool $allLocations,
        array $permissions,
        array $locationIds,
    ): void {
        app(TenantContext::class)->set(
            user: $user,
            business: $business,
            membership: $membership,
            location: $location,
            allLocations: $allLocations,
            permissions: $permissions,
            locationIds: $locationIds,
        );
    }
}
