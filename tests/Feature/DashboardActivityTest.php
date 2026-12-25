<?php

namespace Tests\Feature;

use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardActivityTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_and_recent_activity_endpoints_load(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/dashboard')->assertOk();
        $this->getJson('/api/v1/activity/recent')->assertOk()->assertJsonStructure(['activities']);
    }

    public function test_recent_activity_loads_wallet_transactions_with_clean_wording(): void
    {
        $user = User::factory()->create();
        Transaction::create([
            'user_id' => $user->id,
            'type' => 'deposit',
            'amount_kobo' => 250000,
            'status' => 'completed',
            'description' => 'Anchor deposit via bank (Local Test)',
            'provider' => 'anchor',
            'reference' => 'DAI-ACTIVITY-TEST',
        ]);
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/activity/recent?limit=100')
            ->assertOk()
            ->assertJsonStructure(['activities' => [['id', 'title', 'subtitle', 'amount_kobo', 'direction']]]);

        $items = $response->json('activities');
        $this->assertSame('Bank deposit', $items[0]['title']);
        $this->assertStringNotContainsString('Anchor', $items[0]['subtitle']);
        $this->assertStringNotContainsString('Local Test', $items[0]['subtitle']);
    }
}
