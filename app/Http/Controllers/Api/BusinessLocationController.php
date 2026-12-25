<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BusinessLocation;
use App\Models\BusinessMembershipLocation;
use App\Services\Tenancy\AuditLogger;
use App\Support\Permissions;
use App\Support\TenantPresenter;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BusinessLocationController extends Controller
{
    public function __construct(private AuditLogger $audit) {}

    public function index()
    {
        $this->authorizePermission(Permissions::LOCATIONS_VIEW);
        $context = $this->tenant();

        $locations = BusinessLocation::where('business_id', $context->businessId())
            ->whereIn('id', $context->locationIds())
            ->orderBy('name')
            ->get();

        return response()->json([
            'locations' => $locations->map(fn ($l) => TenantPresenter::location($l))->values(),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorizePermission(Permissions::LOCATIONS_MANAGE);
        $context = $this->tenant();

        $data = $request->validate([
            'name' => 'required|string|max:120',
            'code' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:30',
        ]);

        $code = $data['code'] ?: $this->uniqueCode($context->businessId(), $data['name']);

        abort_if(
            BusinessLocation::where('business_id', $context->businessId())->where('code', $code)->exists(),
            422,
            'A location with that code already exists.',
        );

        $location = BusinessLocation::create([
            'business_id' => $context->businessId(),
            'name' => $data['name'],
            'code' => $code,
            'address' => $data['address'] ?? null,
            'phone' => $data['phone'] ?? null,
            'is_active' => true,
        ]);

        if ($context->membership()) {
            BusinessMembershipLocation::firstOrCreate([
                'membership_id' => $context->membership()->id,
                'location_id' => $location->id,
            ]);
        }

        $this->audit->log('location.created', $location, null, TenantPresenter::location($location));

        return response()->json(['location' => TenantPresenter::location($location)], 201);
    }

    public function update(Request $request, string $id)
    {
        $this->authorizePermission(Permissions::LOCATIONS_MANAGE);
        $context = $this->tenant();

        $location = BusinessLocation::where('business_id', $context->businessId())->findOrFail($id);
        abort_unless(in_array($location->id, $context->locationIds(), true) || $context->isOwner(), 403);

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:120',
            'code' => 'sometimes|required|string|max:20',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:30',
            'is_active' => 'sometimes|boolean',
        ]);

        if (isset($data['code'])) {
            abort_if(
                BusinessLocation::where('business_id', $context->businessId())
                    ->where('code', $data['code'])
                    ->where('id', '!=', $location->id)
                    ->exists(),
                422,
                'A location with that code already exists.',
            );
        }

        if (array_key_exists('is_active', $data) && $data['is_active'] === false) {
            $this->guardLastLocation($location);
        }

        $before = TenantPresenter::location($location);
        $location->update($data);

        $this->audit->log('location.updated', $location, $before, TenantPresenter::location($location->fresh()));

        return response()->json(['location' => TenantPresenter::location($location->fresh())]);
    }

    public function destroy(string $id)
    {
        $this->authorizePermission(Permissions::LOCATIONS_MANAGE);
        $context = $this->tenant();

        $location = BusinessLocation::where('business_id', $context->businessId())->findOrFail($id);
        abort_if($location->business_id !== $context->businessId(), 404);

        $this->guardLastLocation($location);

        $before = TenantPresenter::location($location);
        $location->update(['is_active' => false]);

        $this->audit->log('location.deactivated', $location, $before, TenantPresenter::location($location->fresh()));

        return response()->json(['message' => 'Location deactivated.']);
    }

    private function guardLastLocation(BusinessLocation $location): void
    {
        $active = BusinessLocation::where('business_id', $location->business_id)
            ->where('is_active', true)
            ->count();

        abort_if($active <= 1, 422, 'A business must keep at least one active location.');
    }

    private function uniqueCode(string $businessId, string $name): string
    {
        $base = Str::upper(Str::slug($name, '')) ?: 'LOC';
        $base = substr($base, 0, 12);
        $code = $base;
        $i = 2;

        while (BusinessLocation::where('business_id', $businessId)->where('code', $code)->exists()) {
            $code = $base.$i++;
        }

        return $code;
    }
}
