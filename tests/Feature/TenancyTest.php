<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessInvitation;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\BusinessMembershipLocation;
use App\Models\LedgerEntry;
use App\Models\User;
use App\Models\UserContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TenancyTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_context_contains_business_locations_and_consolidated_access(): void
    {
        [$owner, $business, $locations] = $this->ownerWithLocations(2);
        Sanctum::actingAs($owner);

        $this->getJson('/api/v1/auth/context')
            ->assertOk()
            ->assertJsonPath('business.id', $business->id)
            ->assertJsonPath('role', 'owner')
            ->assertJsonPath('can_view_consolidated', true)
            ->assertJsonCount(2, 'locations');

        $this->postJson('/api/v1/auth/context/switch', [
            'business_id' => $business->id,
            'location_id' => 'all',
        ])->assertOk()
            ->assertJsonPath('all_locations', true)
            ->assertJsonPath('location', null);

        $this->assertDatabaseHas('user_contexts', [
            'user_id' => $owner->id,
            'active_business_id' => $business->id,
        ]);
    }

    public function test_ledger_entries_are_isolated_by_location_and_aggregate_for_all_locations(): void
    {
        [$owner, , $locations] = $this->ownerWithLocations(2);
        Sanctum::actingAs($owner);

        $this->postSale($owner, $locations[0], 1500, 'Sale A');
        $this->postSale($owner, $locations[1], 2500, 'Sale B');

        $this->withHeaders($this->headers($locations[0]->business_id, $locations[0]->id))
            ->getJson('/api/v1/business/ledger?all=1')
            ->assertOk()
            ->assertJsonCount(1, 'entries')
            ->assertJsonPath('entries.0.amount_kobo', 150000)
            ->assertJsonPath('entries.0.location_id', $locations[0]->id);

        $this->withHeaders($this->headers($locations[0]->business_id, $locations[1]->id))
            ->getJson('/api/v1/business/ledger?all=1')
            ->assertOk()
            ->assertJsonCount(1, 'entries')
            ->assertJsonPath('entries.0.amount_kobo', 250000);

        $this->withHeaders($this->headers($locations[0]->business_id, 'all'))
            ->getJson('/api/v1/business/ledger?all=1')
            ->assertOk()
            ->assertJsonCount(2, 'entries');
    }

    public function test_staff_can_only_use_assigned_locations_and_cannot_manage_locations(): void
    {
        [$owner, $business, $locations] = $this->ownerWithLocations(2);
        [$staff, $membership] = $this->member($business, 'sales', [$locations[0]], 'staff@example.com');
        Sanctum::actingAs($staff);

        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->getJson('/api/v1/business/ledger')
            ->assertForbidden();

        $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/ledger')
            ->assertForbidden();

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->postJson('/api/v1/business/locations', ['name' => 'Unauthorised branch'])
            ->assertForbidden();

        $this->assertSame(1, $membership->locations()->count());
        $this->assertSame($owner->id, $business->owner_user_id);
    }

    public function test_staff_without_ledger_view_all_sees_only_their_own_entries(): void
    {
        [, $business, $locations] = $this->ownerWithLocations(1);
        [$owner] = $this->ownerFor($business);
        [$staff] = $this->member($business, 'sales', [$locations[0]], 'sales@example.com');

        $this->postSale($owner, $locations[0], 4000, 'Owner sale');

        Sanctum::actingAs($staff);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/ledger?all=1')
            ->assertOk()
            ->assertJsonCount(0, 'entries');

        $this->postSale($staff, $locations[0], 900, 'Staff sale');

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/ledger?all=1')
            ->assertOk()
            ->assertJsonCount(1, 'entries')
            ->assertJsonPath('entries.0.amount_kobo', 90000);
    }

    public function test_staff_cannot_delete_ledger_entries(): void
    {
        [, $business, $locations] = $this->ownerWithLocations(1);
        [$owner] = $this->ownerFor($business);
        [$staff] = $this->member($business, 'sales', [$locations[0]], 'delete@example.com');

        $entry = $this->postSale($owner, $locations[0], 1200, 'Protected sale');

        Sanctum::actingAs($staff);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->deleteJson("/api/v1/business/ledger/{$entry['id']}")
            ->assertForbidden();

        $this->assertDatabaseHas('ledger_entries', ['id' => $entry['id']]);
    }

    public function test_member_cannot_switch_to_a_business_they_do_not_belong_to(): void
    {
        [$ownerA, $businessA, $locationsA] = $this->ownerWithLocations(1);
        [, $businessB] = $this->ownerWithLocations(1);
        [$staff] = $this->member($businessA, 'sales', [$locationsA[0]], 'isolated@example.com');
        Sanctum::actingAs($staff);

        $this->withHeaders($this->headers($businessB->id))
            ->getJson('/api/v1/auth/context')
            ->assertForbidden();

        $this->postJson('/api/v1/auth/context/switch', ['business_id' => $businessB->id])
            ->assertForbidden();

        $this->assertSame($ownerA->id, $businessA->owner_user_id);
    }

    public function test_invitation_acceptance_creates_membership_with_location_access(): void
    {
        [$owner, $business, $locations] = $this->ownerWithLocations(2);
        Sanctum::actingAs($owner);

        $response = $this->withHeaders($this->headers($business->id))
            ->postJson('/api/v1/business/members', [
                'email' => 'invitee@example.com',
                'role' => 'sales',
                'location_ids' => [$locations[1]->id],
            ])
            ->assertCreated();

        $token = $response->json('token');
        $invitee = User::factory()->create(['email' => 'invitee@example.com']);

        Sanctum::actingAs($invitee);
        $this->flushHeaders();
        $this->postJson('/api/v1/business/invitations/accept', ['token' => $token])
            ->assertOk()
            ->assertJsonPath('business.id', $business->id);

        $membership = BusinessMembership::where('business_id', $business->id)
            ->where('user_id', $invitee->id)
            ->firstOrFail();

        $this->assertSame('sales', $membership->role);
        $this->assertSame([$locations[1]->id], $membership->locations()->pluck('business_locations.id')->all());
        $this->assertNotNull(BusinessInvitation::first()->accepted_at);

        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->getJson('/api/v1/business/ledger')
            ->assertOk();
    }

    public function test_ledger_writes_are_idempotent_per_business(): void
    {
        [$owner, $business, $locations] = $this->ownerWithLocations(1);
        Sanctum::actingAs($owner);

        $payload = [
            'type' => 'sale',
            'entry_type' => 'sale',
            'label' => 'Idempotent sale',
            'amount' => 700,
            'idempotency_key' => 'sale-123',
        ];

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->postJson('/api/v1/business/ledger', $payload)
            ->assertCreated();

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->postJson('/api/v1/business/ledger', $payload)
            ->assertOk()
            ->assertJsonPath('idempotent', true);

        $this->assertSame(1, LedgerEntry::where('business_id', $business->id)->count());
    }

    public function test_location_changes_are_written_to_the_audit_log(): void
    {
        [$owner, $business] = $this->ownerWithLocations(1);
        Sanctum::actingAs($owner);

        $this->withHeaders($this->headers($business->id))
            ->postJson('/api/v1/business/locations', [
                'name' => 'Second shop',
                'code' => 'SHOP2',
            ])
            ->assertCreated();

        $this->assertDatabaseHas('audit_logs', [
            'business_id' => $business->id,
            'actor_user_id' => $owner->id,
            'action' => 'location.created',
        ]);
    }

    public function test_accountant_can_view_consolidated_reports(): void
    {
        [, $business, $locations] = $this->ownerWithLocations(2);
        [$accountant] = $this->member($business, 'accountant', $locations, 'accountant@example.com');
        Sanctum::actingAs($accountant);

        $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/reports/consolidated')
            ->assertOk();

        $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/auth/context')
            ->assertOk()
            ->assertJsonPath('all_locations', true)
            ->assertJsonPath('can_view_consolidated', true);
    }

    public function test_backfill_attaches_legacy_records_and_preserves_them(): void
    {
        $user = User::factory()->create();

        $entry = LedgerEntry::create([
            'user_id' => $user->id,
            'type' => 'sale',
            'entry_type' => 'sale',
            'label' => 'Legacy sale',
            'amount_kobo' => 50000,
            'entry_date' => now(),
        ]);

        Artisan::call('tenancy:backfill');
        $entry->refresh();

        $this->assertNotNull($entry->business_id);
        $this->assertNotNull($entry->location_id);
        $this->assertSame($user->id, $entry->recorded_by_user_id);
        $this->assertDatabaseHas('user_contexts', [
            'user_id' => $user->id,
            'active_business_id' => $entry->business_id,
            'active_location_id' => $entry->location_id,
        ]);
        $this->assertDatabaseHas('businesses', ['id' => $entry->business_id, 'owner_user_id' => $user->id]);
    }

    /** @return array{0: User, 1: Business, 2: array<int, BusinessLocation>} */
    private function ownerWithLocations(int $count): array
    {
        $owner = User::factory()->create();
        $business = Business::create([
            'owner_user_id' => $owner->id,
            'name' => fake()->company(),
            'slug' => fake()->unique()->slug(),
            'currency' => 'NGN',
            'timezone' => 'Africa/Lagos',
            'is_active' => true,
        ]);

        $locations = [];
        for ($i = 0; $i < $count; $i++) {
            $locations[] = BusinessLocation::create([
                'business_id' => $business->id,
                'name' => 'Location '.($i + 1),
                'code' => 'LOC'.($i + 1),
                'is_active' => true,
            ]);
        }

        $membership = BusinessMembership::create([
            'business_id' => $business->id,
            'user_id' => $owner->id,
            'role' => 'owner',
            'status' => 'active',
            'joined_at' => now(),
        ]);

        foreach ($locations as $location) {
            BusinessMembershipLocation::create([
                'membership_id' => $membership->id,
                'location_id' => $location->id,
            ]);
        }

        UserContext::create([
            'user_id' => $owner->id,
            'active_business_id' => $business->id,
            'active_location_id' => $locations[0]->id,
        ]);

        return [$owner, $business, $locations];
    }

    /** @return array{0: User, 1: Business} */
    private function ownerFor(Business $business): array
    {
        return [User::findOrFail($business->owner_user_id), $business];
    }

    /** @return array{0: User, 1: BusinessMembership} */
    private function member(Business $business, string $role, array $locations, string $email): array
    {
        $user = User::factory()->create(['email' => $email]);
        $membership = BusinessMembership::create([
            'business_id' => $business->id,
            'user_id' => $user->id,
            'role' => $role,
            'status' => 'active',
            'joined_at' => now(),
        ]);

        foreach ($locations as $location) {
            BusinessMembershipLocation::create([
                'membership_id' => $membership->id,
                'location_id' => $location->id,
            ]);
        }

        UserContext::updateOrCreate(
            ['user_id' => $user->id],
            ['active_business_id' => $business->id, 'active_location_id' => $locations[0]->id ?? null],
        );

        return [$user, $membership];
    }

    private function postSale(User $user, BusinessLocation $location, float $amount, string $label): array
    {
        Sanctum::actingAs($user);

        return $this->withHeaders($this->headers($location->business_id, $location->id))
            ->postJson('/api/v1/business/ledger', [
                'type' => 'sale',
                'entry_type' => 'sale',
                'label' => $label,
                'amount' => $amount,
            ])
            ->assertCreated()
            ->json('entry');
    }

    private function headers(string $businessId, ?string $locationId = null): array
    {
        $headers = ['X-Business-Id' => $businessId];
        if ($locationId !== null) {
            $headers['X-Location-Id'] = $locationId;
        }

        return $headers;
    }
}
