<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\BusinessMembershipLocation;
use App\Models\Transaction;
use App\Models\User;
use App\Models\UserContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MultiLocationJourneyTest extends TestCase
{
    use RefreshDatabase;

    public function test_three_locations_and_three_reps_stay_isolated_and_owner_sees_every_sale(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(3);
        $reps = [];
        foreach ($locations as $index => $location) {
            [$reps[$index]] = $this->member($business, 'sales', [$location], "rep{$index}@example.com");
        }

        $this->postLedger($reps[0], $business, $locations[0], 'sale', 1000, 'Rep one sale');
        $this->postLedger($reps[1], $business, $locations[1], 'sale', 2000, 'Rep two sale');
        $this->postLedger($reps[2], $business, $locations[2], 'sale', 3000, 'Rep three sale');

        foreach ($locations as $index => $location) {
            Sanctum::actingAs($reps[$index]);
            $this->withHeaders($this->headers($business->id, $location->id))
                ->getJson('/api/v1/business/ledger?all=1')
                ->assertOk()
                ->assertJsonCount(1, 'entries')
                ->assertJsonPath('entries.0.recorded_by_user_id', $reps[$index]->id)
                ->assertJsonPath('entries.0.location_id', $location->id);
        }

        // A rep cannot post into a location they are not assigned to.
        Sanctum::actingAs($reps[0]);
        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->postJson('/api/v1/business/ledger', [
                'type' => 'sale',
                'entry_type' => 'sale',
                'label' => 'Cross-location sale',
                'amount' => 500,
            ])
            ->assertForbidden();

        Sanctum::actingAs($owner);
        $response = $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/ledger?all=1')
            ->assertOk()
            ->assertJsonCount(3, 'entries');

        $recordedBy = collect($response->json('entries'))->pluck('recorded_by_user_id')->all();
        foreach ($reps as $rep) {
            $this->assertContains($rep->id, $recordedBy);
        }

        $report = $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/reports/consolidated?period=month')
            ->assertOk()
            ->assertJsonCount(3, 'locations')
            ->json('report');

        $this->assertSame(600000, $report['revenue_kobo']);
        $this->assertSame(3, $report['sales_count']);
    }

    public function test_owner_consolidated_totals_stay_business_wide_even_from_a_single_location_context(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(2);

        $this->postLedger($owner, $business, $locations[0], 'sale', 1000, 'Shop A sale');
        $this->postLedger($owner, $business, $locations[1], 'sale', 2500, 'Shop B sale');

        // Owner is currently "working" in location A, but the consolidated report
        // must still cover the whole business.
        Sanctum::actingAs($owner);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/reports/consolidated?period=month')
            ->assertOk()
            ->assertJsonPath('report.revenue_kobo', 350000)
            ->assertJsonPath('report.sales_count', 2)
            ->assertJsonCount(2, 'locations');
    }

    public function test_manager_is_limited_to_the_assigned_location_and_cannot_view_all(): void
    {
        [, $business, $locations] = $this->businessWithLocations(2);
        [$manager] = $this->member($business, 'manager', [$locations[0]], 'manager@example.com');

        Sanctum::actingAs($manager);

        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->getJson('/api/v1/business/ledger')
            ->assertForbidden();

        $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/ledger')
            ->assertForbidden();

        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->postJson('/api/v1/business/ledger', [
                'type' => 'sale',
                'entry_type' => 'sale',
                'label' => 'Unauthorised location sale',
                'amount' => 400,
            ])
            ->assertForbidden();

        $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/reports/consolidated')
            ->assertForbidden();

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/ledger')
            ->assertOk();
    }

    public function test_activity_log_is_scoped_to_assigned_locations_and_requires_audit_permission(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(2);
        [$accountant] = $this->member($business, 'accountant', [$locations[0]], 'auditor@example.com');
        [$rep] = $this->member($business, 'sales', [$locations[0]], 'noaudit@example.com');

        $this->postLedger($owner, $business, $locations[0], 'sale', 1000, 'Audited sale');

        Sanctum::actingAs($accountant);
        $this->flushHeaders();

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/audit')
            ->assertOk()
            ->assertJsonPath('logs.0.action', 'ledger.sale_recorded')
            ->assertJsonPath('logs.0.location_id', $locations[0]->id);

        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->getJson('/api/v1/business/audit?location_id='.$locations[1]->id)
            ->assertForbidden();

        Sanctum::actingAs($rep);
        $this->flushHeaders();

        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/audit')
            ->assertForbidden();
    }

    public function test_inventory_is_separated_by_location_but_owner_sees_combined_stock_value(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(2);
        [$repOne] = $this->member($business, 'sales', [$locations[0]], 'inventory-one@example.com');
        [$repTwo] = $this->member($business, 'sales', [$locations[1]], 'inventory-two@example.com');

        Sanctum::actingAs($owner);
        $itemOne = $this->createInventory($business, $locations[0], 'Rice', 20, 100);
        $itemTwo = $this->createInventory($business, $locations[1], 'Beans', 10, 100);

        Sanctum::actingAs($repOne);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/inventory')
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.name', 'Rice')
            ->assertJsonPath('total_value_kobo', 200000);

        Sanctum::actingAs($repTwo);
        $this->withHeaders($this->headers($business->id, $locations[1]->id))
            ->getJson('/api/v1/business/inventory')
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.name', 'Beans')
            ->assertJsonPath('total_value_kobo', 100000);

        // Selling another location's item from this location must look "not found".
        Sanctum::actingAs($repOne);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->postJson("/api/v1/business/inventory/{$itemTwo['id']}/sell", [
                'quantity' => 1,
                'unit_price' => 150,
            ])
            ->assertNotFound();

        Sanctum::actingAs($owner);
        $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/inventory')
            ->assertOk()
            ->assertJsonCount(2, 'items')
            ->assertJsonPath('total_value_kobo', 300000);

        $this->assertNotSame($itemOne['id'], $itemTwo['id']);
    }

    public function test_sales_and_expenses_are_attributed_to_their_locations_in_the_consolidated_report(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(2);

        $this->postLedger($owner, $business, $locations[0], 'sale', 1000, 'Location one sale');
        $this->postLedger($owner, $business, $locations[1], 'sale', 500, 'Location two sale');
        $this->postLedger($owner, $business, $locations[1], 'expense', 300, 'Location two expense');

        Sanctum::actingAs($owner);
        $response = $this->withHeaders($this->headers($business->id, 'all'))
            ->getJson('/api/v1/business/reports/consolidated?period=month')
            ->assertOk()
            ->assertJsonPath('report.revenue_kobo', 150000)
            ->assertJsonPath('report.expenses_kobo', 30000)
            ->assertJsonPath('report.gross_profit_kobo', 150000)
            ->assertJsonPath('report.net_profit_kobo', 120000)
            ->assertJsonPath('report.sales_count', 2);

        $breakdown = collect($response->json('locations'))->keyBy('location.id');

        $this->assertSame(100000, $breakdown[$locations[0]->id]['report']['revenue_kobo']);
        $this->assertSame(0, $breakdown[$locations[0]->id]['report']['expenses_kobo']);

        $this->assertSame(50000, $breakdown[$locations[1]->id]['report']['revenue_kobo']);
        $this->assertSame(30000, $breakdown[$locations[1]->id]['report']['expenses_kobo']);
        $this->assertSame(20000, $breakdown[$locations[1]->id]['report']['net_profit_kobo']);
    }

    public function test_removing_a_member_revokes_their_access_immediately(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(1);
        [$staff, $membership] = $this->member($business, 'sales', [$locations[0]], 'revoked@example.com');

        Sanctum::actingAs($staff);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/ledger')
            ->assertOk();

        Sanctum::actingAs($owner);
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->deleteJson("/api/v1/business/members/{$membership->id}")
            ->assertOk();

        Sanctum::actingAs($staff);
        $this->flushHeaders();
        $this->withHeaders($this->headers($business->id, $locations[0]->id))
            ->getJson('/api/v1/business/ledger')
            ->assertForbidden();

        $this->postJson('/api/v1/auth/context/switch', ['business_id' => $business->id])
            ->assertForbidden();
    }

    public function test_backfill_preserves_personal_savings_transactions(): void
    {
        $user = User::factory()->create();

        $transaction = Transaction::create([
            'user_id' => $user->id,
            'type' => 'deposit',
            'amount_kobo' => 25000,
            'status' => 'completed',
            'reference' => 'DAI-PERSONAL-1',
            'provider' => 'internal',
            'description' => 'Personal savings deposit',
        ]);

        Artisan::call('tenancy:backfill');

        $this->assertDatabaseHas('transactions', [
            'id' => $transaction->id,
            'user_id' => $user->id,
            'amount_kobo' => 25000,
            'reference' => 'DAI-PERSONAL-1',
        ]);
    }

    /** @return array{0: User, 1: Business, 2: array<int, BusinessLocation>} */
    private function businessWithLocations(int $count): array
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

    public function test_inventory_unit_cost_sale_and_quantity_persist_and_stats_stay_accurate(): void
    {
        [$owner, $business, $locations] = $this->businessWithLocations(1);
        Sanctum::actingAs($owner);

        $headers = $this->headers($business->id, $locations[0]->id);

        $created = $this->withHeaders($headers)
            ->postJson('/api/v1/business/inventory', [
                'name' => 'Eggs',
                'unit' => 'crate',
                'cost_price' => 1200.50,
                'sale_price' => 1500,
                'quantity' => 4,
                'low_stock_threshold' => 2,
            ])
            ->assertCreated()
            ->json('item');

        $this->assertSame('crate', $created['unit']);
        $this->assertEquals(1200.5, $created['cost_price']);
        $this->assertEquals(1500, $created['sale_price']);
        $this->assertSame(4, $created['quantity']);
        $this->assertSame(480200, $created['stock_value_kobo']);

        $list = $this->withHeaders($headers)->getJson('/api/v1/business/inventory')->assertOk()->json();
        $this->assertSame(0, $list['low_stock_count']);
        $this->assertSame(480200, $list['total_value_kobo']);

        $updated = $this->withHeaders($headers)
            ->putJson('/api/v1/business/inventory/'.$created['id'], [
                'name' => 'Eggs',
                'unit' => 'pack',
                'cost_price' => 900,
                'sale_price' => 1250,
                'quantity' => 6,
                'low_stock_threshold' => 3,
            ])
            ->assertOk()
            ->json('item');

        $this->assertSame('pack', $updated['unit']);
        $this->assertEquals(900, $updated['cost_price']);
        $this->assertEquals(1250, $updated['sale_price']);
        $this->assertSame(6, $updated['quantity']);

        $listAfter = $this->withHeaders($headers)->getJson('/api/v1/business/inventory')->assertOk()->json();
        $this->assertSame(0, $listAfter['low_stock_count']);
        $this->assertSame(720300, $listAfter['total_value_kobo']);
    }

    /** @return array<string, mixed> */
    private function createInventory(Business $business, BusinessLocation $location, string $name, int $quantity, float $cost): array
    {
        return $this->withHeaders($this->headers($business->id, $location->id))
            ->postJson('/api/v1/business/inventory', [
                'name' => $name,
                'quantity' => $quantity,
                'cost_price' => $cost,
                'sale_price' => $cost + 50,
            ])
            ->assertCreated()
            ->json('item');
    }

    /** @return array<string, mixed> */
    private function postLedger(User $user, Business $business, BusinessLocation $location, string $type, float $amount, string $label): array
    {
        Sanctum::actingAs($user);
        $this->flushHeaders();

        return $this->withHeaders($this->headers($business->id, $location->id))
            ->postJson('/api/v1/business/ledger', [
                'type' => $type,
                'entry_type' => $type,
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
