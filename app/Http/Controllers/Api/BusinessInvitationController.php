<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BusinessInvitation;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\UserContext;
use App\Services\Tenancy\AuditLogger;
use App\Services\Tenancy\PermissionService;
use App\Services\Tenancy\TenantContext;
use App\Support\TenantPresenter;
use Illuminate\Http\Request;

class BusinessInvitationController extends Controller
{
    public function __construct(private AuditLogger $audit) {}

    public function pending(Request $request)
    {
        $user = $request->user();

        $invitations = BusinessInvitation::with(['business', 'location'])
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->whereRaw('LOWER(email) = ?', [strtolower((string) $user->email)])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn ($i) => [
                'id' => $i->id,
                'business' => $i->business ? ['id' => $i->business->id, 'name' => $i->business->name] : null,
                'role' => $i->role,
                'location' => $i->location ? TenantPresenter::location($i->location) : null,
                'expires_at' => $i->expires_at?->toDateTimeString(),
            ]);

        return response()->json(['invitations' => $invitations]);
    }

    public function accept(Request $request)
    {
        $data = $request->validate(['token' => 'required|string']);
        $user = $request->user();

        $invitation = BusinessInvitation::with('business')
            ->where('token_hash', hash('sha256', $data['token']))
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->first();

        abort_unless($invitation, 422, 'This invitation is invalid or has expired.');
        abort_unless(
            strtolower((string) $user->email) === strtolower($invitation->email),
            403,
            'This invitation was sent to a different email address.',
        );
        abort_unless($invitation->business?->is_active, 422, 'This business is no longer available.');

        $business = $invitation->business;
        $locationIds = collect($invitation->location_ids ?? [])
            ->whenEmpty(fn ($c) => collect($invitation->location_id ? [$invitation->location_id] : []))
            ->all();

        $locations = BusinessLocation::where('business_id', $business->id)
            ->whereIn('id', $locationIds)
            ->where('is_active', true)
            ->get();

        $membership = BusinessMembership::firstOrNew([
            'business_id' => $business->id,
            'user_id' => $user->id,
        ]);

        $before = $membership->exists ? TenantPresenter::membership($membership->load(['user', 'locations'])) : null;

        $membership->fill([
            'role' => $invitation->role,
            'status' => 'active',
            'invited_by' => $invitation->invited_by,
            'joined_at' => now(),
        ])->save();

        $membership->locations()->sync($locations->pluck('id')->all());

        $invitation->update(['accepted_at' => now()]);

        UserContext::updateOrCreate(
            ['user_id' => $user->id],
            ['active_business_id' => $business->id, 'active_location_id' => $locations->first()?->id],
        );

        app(TenantContext::class)->set(
            user: $user,
            business: $business,
            membership: $membership,
            location: $locations->first(),
            allLocations: false,
            permissions: app(PermissionService::class)->forMembership($membership),
            locationIds: $locations->pluck('id')->all(),
        );

        $after = TenantPresenter::membership($membership->fresh(['user', 'locations']));
        $this->audit->log('invitation.accepted', $membership, $before, $after);

        return response()->json([
            'member' => $after,
            'business' => [
                'id' => $business->id,
                'name' => $business->name,
            ],
        ]);
    }
}
