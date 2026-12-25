<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\VirtualAccount;
use App\Models\WebhookEvent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AnchorWebhookTest extends TestCase
{
    use RefreshDatabase;

    public function test_approved_webhook_verifies_user_and_creates_deposit_account(): void
    {
        $user = $this->pendingUser('customer-1');

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/accounts' => Http::response([
                'data' => [
                    'id' => 'account-1',
                    'type' => 'DepositAccount',
                    'attributes' => [
                        'status' => 'ACTIVE',
                        'accountName' => $user->full_name,
                        'bank' => ['name' => 'Anchor Bank', 'nipCode' => '000001'],
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/account-numbers*' => Http::response([
                'data' => [
                    [
                        'id' => 'number-1',
                        'type' => 'AccountNumber',
                        'attributes' => [
                            'accountNumber' => '9876543210',
                            'accountName' => $user->full_name,
                            'isDefault' => true,
                            'status' => 'ACTIVE',
                            'bank' => ['name' => 'Anchor Bank', 'nipCode' => '000001'],
                        ],
                    ],
                ],
            ]),
        ]);

        $payload = [
            'data' => [
                'id' => 'evt-approved-1',
                'type' => 'customer.identification.approved',
                'attributes' => ['createdAt' => '2026-01-01T00:00:00'],
                'relationships' => [
                    'customer' => [
                        'data' => ['id' => 'customer-1', 'type' => 'IndividualCustomer'],
                    ],
                ],
            ],
        ];

        $this->postWebhook($payload)->assertOk();

        $user->refresh();

        $this->assertSame('verified', $user->kyc_status);
        $this->assertNotNull($user->kyc_verified_at);

        $account = VirtualAccount::where('user_id', $user->id)->where('is_active', true)->first();

        $this->assertNotNull($account);
        $this->assertSame('anchor', $account->provider);
        $this->assertSame('9876543210', $account->account_number);
        $this->assertSame('account-1', $account->provider_account_id);
        $this->assertSame('processed', WebhookEvent::where('event_id', 'evt-approved-1')->first()->status);
    }

    public function test_top_level_rejected_webhook_marks_user_rejected(): void
    {
        $user = $this->pendingUser('customer-2');

        $payload = [
            'id' => 'evt-rejected-1',
            'type' => 'customer.identification.rejected',
            'attributes' => ['createdAt' => '2026-01-01T00:00:00'],
            'relationships' => [
                'customer' => [
                    'data' => ['id' => 'customer-2', 'type' => 'IndividualCustomer'],
                ],
            ],
        ];

        $this->postWebhook($payload)->assertOk();

        $this->assertSame('rejected', $user->fresh()->kyc_status);
        $this->assertSame('processed', WebhookEvent::where('event_id', 'evt-rejected-1')->first()->status);
    }

    private function pendingUser(string $customerId): User
    {
        return User::factory()->create([
            'kyc_status' => 'pending',
            'anchor_customer_id' => $customerId,
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'female',
            'address_line_1' => '1 Example Street',
            'city' => 'Lagos',
            'state' => 'Lagos',
            'country' => 'NG',
        ]);
    }

    private function postWebhook(array $payload): \Illuminate\Testing\TestResponse
    {
        $raw = json_encode($payload);
        $signature = base64_encode(hash_hmac('sha1', $raw, 'test-webhook-token'));

        return $this->call('POST', '/api/v1/webhooks/anchor', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_ANCHOR_SIGNATURE' => $signature,
        ], $raw);
    }
}
