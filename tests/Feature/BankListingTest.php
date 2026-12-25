<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BankListingTest extends TestCase
{
    use RefreshDatabase;

    public function test_bank_listing_endpoint_returns_banks_over_api(): void
    {
        config()->set('services.payment_provider', 'anchor');

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/banks' => Http::response([
                'data' => [
                    [
                        'id' => 'bank-1',
                        'type' => 'Bank',
                        'attributes' => [
                            'name' => 'Guaranty Trust Bank',
                            'nipCode' => '058',
                        ],
                    ],
                ],
            ]),
        ]);

        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/v1/wallet/banks')
            ->assertOk()
            ->assertJsonPath('banks.0.code', '058')
            ->assertJsonPath('banks.0.name', 'Guaranty Trust Bank');
    }
}
