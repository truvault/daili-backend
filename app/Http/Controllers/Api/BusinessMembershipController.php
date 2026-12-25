<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\BusinessInvitation;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\User;
use App\Models\UserContext;
use App\Services\Tenancy\AuditLogger;
use App\Support\Permissions;
use App\Support\TenantPresenter;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BusinessMembershipController extends Controller
{
    public function __construct(private AuditLogger $audit) {}

    public function index()
    {
        $this->authorizePermission(Permissions::MEMBERS_VIEW);
        $context = $this->tenant();

        $members = BusinessMembership::with(['user', 'locations'])
            ->where('business_id', $context->businessId())
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->orderBy('created_at')
            ->get()
            ->map(fn ($m) => TenantPresenter::membership($m));

        $invitations = BusinessInvitation::with('location')
            ->where('business_id', $context->businessId())
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->get()
            ->map(fn ($i) => $this->invitationShape($i));

        return response()->json([
            'members' => $members,
            'invitations' => $invitations,
            'roles' => collect(Permissions::roles())
                ->map(fn ($label, $key) => ['key' => $key, 'label' => $label])
                ->values(),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorizePermission(Permissions::MEMBERS_MANAGE);
        $context = $this->tenant();

        $data = $request->validate([
            'email' => 'required|email|max:190',
            'role' => ['required', 'string', Rule::in($this->assignableRoles())],
            'location_ids' => 'nullable|array',
            'location_ids.*' => 'uuid',
        ]);

        abort_if($data['role'] === 'admin' && ! $context->isOwner(), 403, 'Only the owner can add administrators.');

        $business = $context->business();
        $locations = $this->validateLocationIds($business, $data['location_ids'] ?? []);

        $existingUser = User::where('email', $data['email'])->first();
        if ($existingUser && $existingUser->membershipFor($business->id)) {
            return response()->json(['message' => 'This person is already a member.'], 422);
        }

        $token = Str::random(48);
        $invitation = BusinessInvitation::create([
            'business_id' => $business->id,
            'location_id' => $locations->first()?->id,
            'location_ids' => $locations->pluck('id')->all(),
            'email' => strtolower($data['email']),
            'role' => $data['role'],
            'token_hash' => hash('sha256', $token),
            'invited_by' => $context->user()->id,
            'expires_at' => now()->addDays(7),
        ]);

        $this->audit->log('member.invited', $invitation, null, $this->invitationShape($invitation));

        return response()->json([
            'invitation' => $this->invitationShape($invitation),
            'token' => $token,
            'message' => 'Invitation created. Share the token with the invitee.',
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $this->authorizePermission(Permissions::MEMBERS_MANAGE);
        $context = $this->tenant();

        $membership = BusinessMembership::with(['user', 'locations'])
            ->where('business_id', $context->businessId())
            ->findOrFail($id);

        abort_if($membership->role === 'owner', 403, 'The business owner cannot be modified.');

        if (! $context->isOwner() && in_array($membership->role, ['admin'], true)) {
            abort(403, 'Only the owner can modify administrators.');
        }

        $data = $request->validate([
            'role' => ['sometimes', 'required', 'string', Rule::in($this->assignableRoles())],
            'status' => ['sometimes', 'required', Rule::in(['active', 'suspended'])],
            'location_ids' => 'sometimes|array',
            'location_ids.*' => 'uuid',
        ]);

        if (isset($data['role']) && $data['role'] === 'admin' && ! $context->isOwner()) {
            abort(403, 'Only the owner can promote administrators.');
        }

        $before = TenantPresenter::membership($membership->load(['user', 'locations']));

        if (isset($data['role'])) {
            $membership->role = $data['role'];
        }
        if (isset($data['status'])) {
            $membership->status = $data['status'];
        }
        $membership->save();

        if (array_key_exists('location_ids', $data)) {
            $locations = $this->validateLocationIds($context->business(), $data['location_ids']);
            $membership->locations()->sync($locations->pluck('id')->all());
        }

        if ($membership->status !== 'active') {
            UserContext::where('user_id', $membership->user_id)
                ->where('active_business_id', $context->businessId())
                ->update(['active_business_id' => null, 'active_location_id' => null]);
        }

        $after = TenantPresenter::membership($membership->fresh(['user', 'locations']));
        $this->audit->log('member.updated', $membership, $before, $after);

        return response()->json(['member' => $after]);
    }

    public function destroy(string $id)
    {
        $this->authorizePermission(Permissions::MEMBERS_MANAGE);
        $context = $this->tenant();

        $membership = BusinessMembership::where('business_id', $context->businessId())->findOrFail($id);

        abort_if($membership->role === 'owner', 403, 'The business owner cannot be removed.');
        abort_if($membership->user_id === $context->user()->id, 422, 'You cannot remove yourself.');

        if (! $context->isOwner() && $membership->role === 'admin') {
            abort(403, 'Only the owner can remove administrators.');
        }

        $before = TenantPresenter::membership($membership->load(['user', 'locations']));
        UserContext::where('user_id', $membership->user_id)
            ->where('active_business_id', $context->businessId())
            ->update(['active_business_id' => null, 'active_location_id' => null]);

        $membership->delete();
        $this->audit->log('member.removed', $membership, $before, null);

        return response()->json(['message' => 'Member removed.']);
    }

    /** @return list<string> */
    private function assignableRoles(): array
    {
        return array_values(array_diff(array_keys(Permissions::roles()), ['owner']));
    }

    private function validateLocationIds(Business $business, array $ids)
    {
        if ($ids === []) {
            return collect();
        }

        $locations = BusinessLocation::where('business_id', $business->id)
            ->whereIn('id', $ids)
            ->where('is_active', true)
            ->get();

        abort_if($locations->count() !== count(array_unique($ids)), 422, 'One or more locations are invalid.');

        return $locations;
    }

    private function invitationShape(BusinessInvitation $invitation): array
    {
        return [
            'id' => $invitation->id,
            'email' => $invitation->email,
            'role' => $invitation->role,
            'location_id' => $invitation->location_id,
            'location_ids' => $invitation->location_ids ?? [],
            'expires_at' => $invitation->expires_at?->toDateTimeString(),
            'accepted_at' => $invitation->accepted_at?->toDateTimeString(),
            'created_at' => $invitation->created_at?->toDateTimeString(),
        ];
    }
}
