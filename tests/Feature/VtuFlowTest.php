<?php

namespace Tests\Feature;

use App\Models\LedgerEntry;
use App\Models\Transaction;
use App\Models\User;
use App\Models\VirtualAccount;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class VtuFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_airtime_purchase_debits_wallet_and_records_a_business_sale(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 100_000);
        $this->depositAccount($user);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/bills/billers?*' => Http::response([
                'data' => [
                    ['id' => 'biller-mtn', 'attributes' => ['name' => 'MTN', 'slug' => 'mtn', 'category' => 'airtime']],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers/*/products' => Http::response([
                'data' => [
                    [
                        'id' => 'product-airtime',
                        'type' => 'AirtimeProduct',
                        'attributes' => [
                            'name' => 'MTN Airtime',
                            'slug' => 'mtn-airtime',
                            'price' => ['type' => 'Range', 'minimumAmount' => 10_000, 'maximumAmount' => 5_000_000, 'currency' => 'NGN'],
                        ],
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills' => Http::response([
                'data' => [
                    'id' => 'bill-1',
                    'type' => 'Bill',
                    'attributes' => [
                        'reference' => 'ignored',
                        'status' => 'COMPLETED',
                        'amount' => 50_000,
                        'commissionAmount' => 1_000,
                        'phoneNumber' => '2348031234567',
                        'category' => 'airtime',
                        'detail' => ['provider' => 'mtn', 'product' => 'Airtime'],
                    ],
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/v1/vtu/purchase', [
            'category' => 'airtime',
            'biller_id' => 'biller-mtn',
            'phone_number' => '08031234567',
            'amount' => 500,
            'buyer_name' => 'Ada',
            'pin' => '123456',
            'idempotency_key' => 'attempt-1',
        ]);

        $response->assertCreated()
            ->assertJsonPath('transaction.status', 'completed')
            ->assertJsonPath('transaction.type', 'vtu');

        $this->assertSame(50_000, $user->wallet->fresh()->total_balance_kobo);

        $tx = Transaction::where('user_id', $user->id)->where('type', 'vtu')->firstOrFail();
        $this->assertSame('completed', $tx->status);
        $this->assertSame(50_000, $tx->amount_kobo);
        $this->assertSame('vtu:attempt-1', $tx->idempotency_key);
        $this->assertSame('2348031234567', $tx->metadata['phone_number']);
        $this->assertSame('Ada', $tx->metadata['buyer_name']);

        Http::assertSent(function ($request) {
            return $request->url() === 'https://api.sandbox.getanchor.co/api/v1/bills'
                && $request->method() === 'POST'
                && $request['data']['type'] === 'Airtime'
                && $request['data']['attributes']['amount'] === 50_000
                && $request['data']['attributes']['phoneNumber'] === '2348031234567'
                && $request['data']['attributes']['provider'] === 'mtn'
                && $request['data']['relationships']['account']['data']['id'] === 'account-1';
        });

        $entry = LedgerEntry::where('category', 'vtu')->firstOrFail();
        $this->assertSame('sale', $entry->entry_type);
        $this->assertSame(50_000, $entry->amount_kobo);
        $this->assertSame(50_000, $entry->cost_kobo);
        $this->assertStringContainsString('Ada', $entry->label);
        $this->assertNotNull($entry->business_id);
        $this->assertSame('vtu:'.$tx->reference, $entry->idempotency_key);
    }

    public function test_data_purchase_uses_the_server_side_plan_price(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 200_000);
        $this->depositAccount($user);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/bills/billers?*' => Http::response([
                'data' => [
                    ['id' => 'biller-mtn', 'attributes' => ['name' => 'MTN', 'slug' => 'mtn', 'category' => 'data']],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers/*/products' => Http::response([
                'data' => [
                    [
                        'id' => 'plan-1',
                        'type' => 'DataProduct',
                        'attributes' => [
                            'name' => '1.5GB - 30 days',
                            'slug' => 'mtn-1-5gb-30d',
                            'price' => ['type' => 'Fixed', 'minimumAmount' => 100_000, 'maximumAmount' => 100_000, 'currency' => 'NGN'],
                        ],
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills' => Http::response([
                'data' => [
                    'id' => 'bill-2',
                    'attributes' => [
                        'status' => 'COMPLETED',
                        'amount' => 100_000,
                        'commissionAmount' => 2_000,
                        'phoneNumber' => '2348031234567',
                        'category' => 'data',
                    ],
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/vtu/purchase', [
            'category' => 'data',
            'biller_id' => 'biller-mtn',
            'product_slug' => 'mtn-1-5gb-30d',
            'phone_number' => '08031234567',
            'selling_price' => 1100,
            'pin' => '123456',
        ])->assertCreated();

        $this->assertSame(100_000, $user->wallet->fresh()->total_balance_kobo);

        Http::assertSent(function ($request) {
            return $request->url() === 'https://api.sandbox.getanchor.co/api/v1/bills'
                && $request['data']['type'] === 'Data'
                && $request['data']['attributes']['productSlug'] === 'mtn-1-5gb-30d'
                && $request['data']['attributes']['amount'] === 100_000;
        });

        $entry = LedgerEntry::where('category', 'vtu')->firstOrFail();
        $this->assertSame(110_000, $entry->amount_kobo);
        $this->assertSame(100_000, $entry->cost_kobo);
    }

    public function test_purchase_is_rejected_when_the_wallet_balance_is_insufficient(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 5_000);
        $this->depositAccount($user);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/bills/billers?*' => Http::response([
                'data' => [
                    ['id' => 'biller-mtn', 'attributes' => ['name' => 'MTN', 'slug' => 'mtn', 'category' => 'airtime']],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers/*/products' => Http::response([
                'data' => [
                    [
                        'id' => 'product-airtime',
                        'attributes' => [
                            'name' => 'MTN Airtime',
                            'slug' => 'mtn-airtime',
                            'price' => ['type' => 'Range', 'minimumAmount' => 10_000, 'maximumAmount' => 5_000_000],
                        ],
                    ],
                ],
            ]),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/vtu/purchase', [
            'category' => 'airtime',
            'biller_id' => 'biller-mtn',
            'phone_number' => '08031234567',
            'amount' => 500,
            'pin' => '123456',
        ])->assertStatus(422)
            ->assertJsonPath('message', 'Insufficient available balance.');

        $this->assertSame(5_000, $user->wallet->fresh()->total_balance_kobo);
        $this->assertSame(0, Transaction::where('type', 'vtu')->count());
        Http::assertNotSent(fn ($request) => $request->url() === 'https://api.sandbox.getanchor.co/api/v1/bills');
    }

    public function test_failed_provider_call_refunds_the_wallet_and_marks_the_transaction_failed(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 100_000);
        $this->depositAccount($user);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/bills/billers?*' => Http::response([
                'data' => [
                    ['id' => 'biller-mtn', 'attributes' => ['name' => 'MTN', 'slug' => 'mtn', 'category' => 'airtime']],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers/*/products' => Http::response([
                'data' => [
                    [
                        'id' => 'product-airtime',
                        'attributes' => [
                            'name' => 'MTN Airtime',
                            'slug' => 'mtn-airtime',
                            'price' => ['type' => 'Range', 'minimumAmount' => 10_000, 'maximumAmount' => 5_000_000],
                        ],
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills' => Http::response([
                'data' => [
                    'id' => 'bill-3',
                    'attributes' => [
                        'status' => 'FAILED',
                        'amount' => 50_000,
                        'phoneNumber' => '2348031234567',
                    ],
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/vtu/purchase', [
            'category' => 'airtime',
            'biller_id' => 'biller-mtn',
            'phone_number' => '08031234567',
            'amount' => 500,
            'pin' => '123456',
        ])->assertStatus(422);

        $this->assertSame(100_000, $user->wallet->fresh()->total_balance_kobo);
        $tx = Transaction::where('type', 'vtu')->firstOrFail();
        $this->assertSame('failed', $tx->status);
        $this->assertSame(0, LedgerEntry::where('category', 'vtu')->count());
    }

    public function test_bills_successful_webhook_completes_a_pending_purchase_and_records_the_sale(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 50_000);
        $this->depositAccount($user);

        $business = \App\Models\Business::create([
            'owner_user_id' => $user->id,
            'name' => 'Test Store',
            'slug' => 'test-store',
            'business_type' => 'retail',
            'currency' => 'NGN',
            'timezone' => 'Africa/Lagos',
            'is_active' => true,
        ]);

        $tx = Transaction::create([
            'user_id' => $user->id,
            'type' => 'vtu',
            'amount_kobo' => 50_000,
            'status' => 'pending',
            'reference' => 'DAI-VTU-1',
            'provider' => 'anchor',
            'provider_reference' => 'bill-9',
            'description' => 'MTN airtime purchase for 2348031234567',
            'metadata' => [
                'category' => 'airtime',
                'provider_name' => 'MTN',
                'product_name' => 'Airtime',
                'phone_number' => '2348031234567',
                'cost_kobo' => 50_000,
                'selling_price_kobo' => 55_000,
                'buyer_name' => 'Ada',
                'recorded_by_user_id' => $user->id,
                'business_id' => $business->id,
            ],
            'idempotency_key' => 'vtu:DAI-VTU-1',
        ]);

        $payload = [
            'id' => 'evt-bill-1',
            'type' => 'bills.successful',
            'attributes' => ['createdAt' => '2026-01-01T00:00:00'],
            'relationships' => [
                'bill' => [
                    'data' => ['id' => 'bill-9', 'type' => 'Bill'],
                ],
            ],
        ];

        $raw = json_encode($payload);
        $signature = base64_encode(hash_hmac('sha1', $raw, 'test-webhook-token'));

        $this->call('POST', '/api/v1/webhooks/anchor', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_ANCHOR_SIGNATURE' => $signature,
        ], $raw)->assertOk();

        $this->assertSame('completed', $tx->fresh()->status);

        $entry = LedgerEntry::where('category', 'vtu')->firstOrFail();
        $this->assertSame(55_000, $entry->amount_kobo);
        $this->assertSame(50_000, $entry->cost_kobo);
        $this->assertStringContainsString('Ada', $entry->label);
    }

    public function test_electricity_purchase_validates_meter_and_sends_anchor_electricity_payload(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 300_000);
        $this->depositAccount($user);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/bills/customer-validation/*' => Http::response([
                'data' => [
                    'id' => 'validation-1',
                    'attributes' => [
                        'customerName' => 'Ada Okafor',
                        'customerNumber' => '12345678901',
                        'customerAddress' => 'Ikeja',
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers?*' => Http::response([
                'data' => [
                    ['id' => 'biller-ikeja', 'attributes' => ['name' => 'Ikeja Electric', 'slug' => 'ikeja-electric', 'category' => 'electricity']],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers/*/products' => Http::response([
                'data' => [
                    [
                        'id' => 'product-prepaid',
                        'attributes' => [
                            'name' => 'Prepaid',
                            'slug' => 'ikeja-prepaid',
                            'price' => ['type' => 'Range', 'minimumAmount' => 50_000, 'maximumAmount' => 1_000_000, 'currency' => 'NGN'],
                        ],
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills' => Http::response([
                'data' => [
                    'id' => 'bill-electricity',
                    'attributes' => [
                        'status' => 'COMPLETED',
                        'amount' => 200_000,
                        'commissionAmount' => 1_500,
                        'category' => 'electricity',
                    ],
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/vtu/validate-customer', [
            'category' => 'electricity',
            'biller_id' => 'biller-ikeja',
            'product_slug' => 'ikeja-prepaid',
            'customer_reference' => '12345678901',
        ])->assertOk()->assertJsonPath('customer_name', 'Ada Okafor');

        $purchase = $this->postJson('/api/v1/vtu/purchase', [
            'category' => 'electricity',
            'biller_id' => 'biller-ikeja',
            'product_slug' => 'ikeja-prepaid',
            'phone_number' => '08031234567',
            'customer_reference' => '12345678901',
            'customer_name' => 'Ada Okafor',
            'customer_address' => 'Ikeja',
            'meter_type' => 'prepaid',
            'amount' => 2000,
            'pin' => '123456',
        ]);
        $purchase->assertCreated()->assertJsonPath('transaction.status', 'completed');

        $this->assertSame(100_000, $user->wallet->fresh()->total_balance_kobo);

        Http::assertSent(fn ($request) => $request->url() === 'https://api.sandbox.getanchor.co/api/v1/bills'
            && $request['data']['type'] === 'Electricity'
            && $request['data']['attributes']['meterAccountNumber'] === '12345678901'
            && $request['data']['attributes']['productSlug'] === 'ikeja-prepaid'
            && $request['data']['attributes']['amount'] === 200_000
            && $request['data']['attributes']['phoneNumber'] === '2348031234567');

        $tx = Transaction::where('user_id', $user->id)->where('type', 'vtu')->firstOrFail();
        $this->assertSame('12345678901', $tx->metadata['customer_reference']);
        $this->assertStringContainsString('meter 12345678901', $tx->description);
    }

    public function test_cable_purchase_uses_fixed_bouquet_price_and_television_payload(): void
    {
        $user = $this->verifiedUser();
        $this->wallet($user, 2_000_000);
        $this->depositAccount($user);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/bills/customer-validation/*' => Http::response([
                'data' => [
                    'attributes' => ['customerName' => 'Bola Adeyemi', 'customerNumber' => '7021012345'],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers?*' => Http::response([
                'data' => [
                    ['id' => 'biller-dstv', 'attributes' => ['name' => 'DStv', 'slug' => 'dstv', 'category' => 'television']],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills/billers/*/products' => Http::response([
                'data' => [
                    [
                        'id' => 'package-compact',
                        'attributes' => [
                            'name' => 'Compact',
                            'slug' => 'dstv-compact',
                            'price' => ['type' => 'Fixed', 'minimumAmount' => 1_900_000, 'maximumAmount' => 1_900_000, 'currency' => 'NGN'],
                        ],
                    ],
                ],
            ]),
            'api.sandbox.getanchor.co/api/v1/bills' => Http::response([
                'data' => [
                    'id' => 'bill-cable',
                    'attributes' => [
                        'status' => 'COMPLETED',
                        'amount' => 1_900_000,
                        'commissionAmount' => 5_000,
                        'category' => 'television',
                    ],
                ],
            ], 201),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/vtu/purchase', [
            'category' => 'cable',
            'biller_id' => 'biller-dstv',
            'product_slug' => 'dstv-compact',
            'phone_number' => '08031234567',
            'customer_reference' => '7021012345',
            'customer_name' => 'Bola Adeyemi',
            'subscription_type' => 'Popular',
            'pin' => '123456',
        ])->assertCreated()->assertJsonPath('transaction.status', 'completed');

        $this->assertSame(100_000, $user->wallet->fresh()->total_balance_kobo);

        Http::assertSent(fn ($request) => $request->url() === 'https://api.sandbox.getanchor.co/api/v1/bills'
            && $request['data']['type'] === 'Television'
            && $request['data']['attributes']['smartCardNumber'] === '7021012345'
            && $request['data']['attributes']['productSlug'] === 'dstv-compact'
            && $request['data']['attributes']['amount'] === 1_900_000);

        $entry = LedgerEntry::where('category', 'vtu')->firstOrFail();
        $this->assertSame(1_900_000, $entry->amount_kobo);
        $this->assertStringContainsString('cable', $entry->label);
    }

    private function verifiedUser(): User
    {
        return User::factory()->create([
            'kyc_status' => 'verified',
            'kyc_verified_at' => now(),
            'pin_hash' => Hash::make('123456'),
            'anchor_customer_id' => 'customer-1',
        ]);
    }

    private function wallet(User $user, int $balanceKobo): Wallet
    {
        return Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => $balanceKobo,
            'saved_amount_kobo' => 0,
        ]);
    }

    private function depositAccount(User $user): VirtualAccount
    {
        return VirtualAccount::create([
            'user_id' => $user->id,
            'provider' => 'anchor',
            'account_number' => '9876543210',
            'account_name' => $user->full_name,
            'bank_name' => 'Anchor Bank',
            'provider_account_id' => 'account-1',
            'provider_customer_id' => 'customer-1',
            'is_active' => true,
        ]);
    }
}
