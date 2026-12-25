<?php

namespace Tests\Feature;

use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LegacyMonnifyReadTest extends TestCase
{
    use RefreshDatabase;

    public function test_legacy_monnify_transactions_remain_readable(): void
    {
        $user = User::factory()->create();

        Transaction::create([
            'user_id' => $user->id,
            'type' => 'deposit',
            'amount_kobo' => 250000,
            'status' => 'completed',
            'reference' => 'DAI-LEGACY0001',
            'provider_reference' => 'MNFY|LEGACY|0001',
            'provider' => 'monnify',
            'description' => 'Legacy Monnify funding',
        ]);

        Transaction::create([
            'user_id' => $user->id,
            'type' => 'deposit',
            'amount_kobo' => 50000,
            'status' => 'completed',
            'reference' => 'DAI-ANCHOR0001',
            'provider_reference' => 'anchor-inbound-1',
            'provider' => 'anchor',
            'description' => 'Anchor funding',
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/transactions')->assertOk();

        $providers = collect($response->json('transactions'))->pluck('provider')->all();

        $this->assertContains('monnify', $providers);
        $this->assertContains('anchor', $providers);
        $this->assertSame(2, $response->json('pagination.total'));
    }
}
