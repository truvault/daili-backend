<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class KycFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_insufficient_provider_balance_returns_actionable_error(): void
    {
        $user = User::factory()->create(['kyc_status' => 'none']);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/customers' => Http::response([
                'data' => ['id' => 'customer-1', 'type' => 'IndividualCustomer'],
            ]),
            'api.sandbox.getanchor.co/api/v1/customers/customer-1/verification/individual' => Http::response([
                'errors' => [
                    [
                        'title' => 'Bad Request',
                        'status' => '400',
                        'detail' => 'Insufficient balance',
                    ],
                ],
            ], 400),
        ]);

        Sanctum::actingAs($user);

        $this->putJson('/api/v1/profile/kyc', [
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'female',
            'address_line_1' => '1 Example Street',
            'city' => 'Lagos',
            'state' => 'Lagos',
        ])
            ->assertStatus(503)
            ->assertJson([
                'error_code' => 'provider_insufficient_balance',
            ])
            ->assertJsonPath('message', 'Balance is insufficient.');
    }

    public function test_validation_error_from_provider_is_returned_to_user(): void
    {
        $user = User::factory()->create(['kyc_status' => 'none']);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/customers' => Http::response([
                'data' => ['id' => 'customer-1', 'type' => 'IndividualCustomer'],
            ]),
            'api.sandbox.getanchor.co/api/v1/customers/customer-1/verification/individual' => Http::response([
                'errors' => [
                    [
                        'title' => 'Bad Request',
                        'status' => '400',
                        'detail' => 'BVN does not match the customer name.',
                    ],
                ],
            ], 400),
        ]);

        Sanctum::actingAs($user);

        $this->putJson('/api/v1/profile/kyc', [
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'female',
            'address_line_1' => '1 Example Street',
            'city' => 'Lagos',
            'state' => 'Lagos',
        ])
            ->assertStatus(422)
            ->assertJson([
                'message' => 'BVN does not match the customer name.',
                'error_code' => 'provider_validation_error',
            ]);
    }
}
