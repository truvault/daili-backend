<?php

namespace Tests\Unit;

use App\Services\Payment\Anchor\AnchorApiException;
use App\Services\Payment\Anchor\AnchorClient;
use App\Services\Payment\Anchor\AnchorProvider;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AnchorProviderTest extends TestCase
{
    private AnchorProvider $provider;

    protected function setUp(): void
    {
        parent::setUp();

        $this->provider = new AnchorProvider(
            new AnchorClient('https://api.sandbox.getanchor.co', 'test-key', 'webhook-token')
        );
    }

    public function test_it_maps_banks_from_anchor_response(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/banks' => Http::response([
                'data' => [
                    [
                        'id' => 'bank-1',
                        'type' => 'Bank',
                        'attributes' => [
                            'name' => 'Example Bank',
                            'nipCode' => '000013',
                            'cbnCode' => '013',
                        ],
                    ],
                    [
                        'id' => 'bank-2',
                        'type' => 'Bank',
                        'attributes' => [
                            'name' => 'Duplicate Bank',
                            'nipCode' => '000013',
                        ],
                    ],
                ],
            ]),
        ]);

        $banks = $this->provider->getBanks();

        $this->assertSame([
            ['name' => 'Example Bank', 'code' => '000013', 'id' => 'bank-1'],
        ], $banks);

        Http::assertSent(fn (Request $request) => $request->hasHeader('x-anchor-key', 'test-key'));
    }

    public function test_it_resolves_an_account(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/payments/verify-account/000013/0123456789' => Http::response([
                'data' => [
                    'attributes' => [
                        'accountName' => 'JANE DOE',
                        'accountNumber' => '0123456789',
                        'bank' => [
                            'name' => 'Example Bank',
                            'nipCode' => '000013',
                        ],
                    ],
                ],
            ]),
        ]);

        $account = $this->provider->resolveAccount('0123456789', '000013');

        $this->assertSame('JANE DOE', $account['account_name']);
        $this->assertSame('0123456789', $account['account_number']);
        $this->assertSame('000013', $account['bank_code']);
        $this->assertSame('Example Bank', $account['bank_name']);
    }

    public function test_it_creates_a_customer_with_bvn_kyc_payload(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/customers' => Http::response([
                'data' => [
                    'id' => 'customer-1',
                    'type' => 'IndividualCustomer',
                    'attributes' => ['verification' => ['status' => 'PENDING']],
                ],
            ]),
        ]);

        $customer = $this->provider->createCustomer([
            'full_name' => 'Jane Amaka Doe',
            'email' => 'jane@example.com',
            'phone' => '+2348012345678',
            'address_line_1' => '1 Example Street',
            'city' => 'Lagos',
            'state' => 'Lagos',
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'female',
        ]);

        $this->assertSame('customer-1', $customer['id']);

        Http::assertSent(function (Request $request) {
            if (! str_ends_with($request->url(), '/api/v1/customers')) {
                return false;
            }

            $attributes = $request['data']['attributes'];

            return $request['data']['type'] === 'IndividualCustomer'
                && $attributes['fullName'] === [
                    'firstName' => 'Jane',
                    'middleName' => 'Amaka',
                    'lastName' => 'Doe',
                ]
                && $attributes['phoneNumber'] === '+2348012345678'
                && $attributes['identificationLevel2']['bvn'] === '12345678901'
                && $attributes['identificationLevel2']['gender'] === 'Female';
        });
    }

    public function test_it_submits_individual_kyc(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/customers/customer-1/verification/individual' => Http::response([
                'data' => ['type' => 'Verification', 'attributes' => ['message' => 'Pending review']],
            ]),
        ]);

        $result = $this->provider->submitIndividualKyc('customer-1', [
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'm',
        ]);

        $this->assertSame('pending', $result['status']);
        $this->assertSame('Pending review', $result['message']);

        Http::assertSent(function (Request $request) {
            $attributes = $request['data']['attributes'];

            return $attributes['level'] === 'TIER_2'
                && $attributes['level2']['gender'] === 'Male';
        });
    }

    public function test_it_creates_a_deposit_account_and_fetches_the_default_number(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/accounts' => Http::response([
                'data' => [
                    'id' => 'account-1',
                    'type' => 'DepositAccount',
                    'attributes' => [
                        'status' => 'ACTIVE',
                        'accountName' => 'JANE DOE',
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
                            'accountName' => 'JANE DOE',
                            'isDefault' => true,
                            'permanent' => true,
                            'bank' => ['name' => 'Anchor Bank', 'nipCode' => '000001'],
                        ],
                    ],
                ],
            ]),
        ]);

        $account = $this->provider->createVirtualAccount([
            'anchor_customer_id' => 'customer-1',
            'full_name' => 'Jane Doe',
        ]);

        $this->assertSame('9876543210', $account['account_number']);
        $this->assertSame('account-1', $account['provider_reference']);
        $this->assertSame('customer-1', $account['provider_customer_id']);
        $this->assertSame('000001', $account['bank_code']);
    }

    public function test_it_initiates_a_book_transfer_between_deposit_accounts(): void
    {
        config(['services.anchor.deposit_product' => 'SAVINGS']);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/transfers' => Http::response([
                'data' => [
                    'id' => 'transfer-1',
                    'type' => 'BookTransfer',
                    'attributes' => ['status' => 'SUCCESSFUL', 'amount' => 250000, 'reference' => 'ref-1'],
                ],
            ]),
        ]);

        $result = $this->provider->initiateBookTransfer([
            'source_account_id' => 'account-source',
            'destination_account_id' => 'account-destination',
            'amount_kobo' => 250000,
            'reference' => 'ref-1',
            'description' => 'Payment to Jane',
        ]);

        $this->assertSame('success', $result['status']);
        $this->assertSame(250000, $result['amount_kobo']);

        Http::assertSent(function (Request $request) {
            $relationships = $request['data']['relationships'];

            return $request['data']['type'] === 'BookTransfer'
                && $relationships['account']['data']['id'] === 'account-source'
                && $relationships['destinationAccount']['data']['id'] === 'account-destination'
                && $request->hasHeader('x-anchor-idempotent-key', 'ref-1');
        });
    }

    public function test_it_initiates_a_nip_transfer_with_a_counterparty(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/counterparties' => Http::response([
                'data' => ['id' => 'counterparty-1', 'type' => 'CounterParty'],
            ]),
            'api.sandbox.getanchor.co/api/v1/transfers' => Http::response([
                'data' => [
                    'id' => 'transfer-2',
                    'type' => 'NIPTransfer',
                    'attributes' => ['status' => 'PENDING', 'amount' => 100000, 'reference' => 'ref-2'],
                ],
            ]),
        ]);

        $result = $this->provider->initiateTransfer([
            'provider_account_id' => 'account-source',
            'account_name' => 'JOHN DOE',
            'account_number' => '0123456789',
            'bank_code' => '000013',
            'amount_kobo' => 100000,
            'reference' => 'ref-2',
        ]);

        $this->assertSame('pending', $result['status']);

        Http::assertSent(function (Request $request) {
            return $request['data']['type'] === 'NIPTransfer'
                && $request['data']['relationships']['counterParty']['data']['id'] === 'counterparty-1';
        });
    }

    public function test_it_verifies_a_transfer_by_reference(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/transfers/by-reference/ref-1' => Http::response([
                'data' => [
                    'id' => 'transfer-1',
                    'attributes' => ['status' => 'SUCCESSFUL', 'amount' => 250000, 'reference' => 'ref-1'],
                ],
            ]),
        ]);

        $result = $this->provider->verifyTransferByReference('ref-1');

        $this->assertSame('success', $result['status']);
        $this->assertSame('transfer-1', $result['provider_reference']);
    }

    public function test_it_fetches_an_inbound_transfer(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/inbound-transfers/inbound-1' => Http::response([
                'data' => [
                    'id' => 'inbound-1',
                    'attributes' => [
                        'status' => 'COMPLETED',
                        'amount' => 50000,
                        'reference' => 'deposit-1',
                        'accountNumber' => '9876543210',
                    ],
                ],
            ]),
        ]);

        $result = $this->provider->fetchInboundTransfer('inbound-1');

        $this->assertSame('success', $result['status']);
        $this->assertSame(50000, $result['amount_kobo']);
        $this->assertSame('9876543210', $result['account_number']);
    }

    public function test_it_validates_webhook_signatures(): void
    {
        $payload = '{"type":"book.transfer.successful"}';
        $signature = base64_encode(hash_hmac('sha1', $payload, 'webhook-token'));

        $this->assertTrue($this->provider->validateWebhookSignature($payload, $signature));
        $this->assertFalse($this->provider->validateWebhookSignature($payload, 'invalid'));
    }

    public function test_it_raises_a_structured_exception_for_api_errors(): void
    {
        Http::fake([
            'api.sandbox.getanchor.co/api/v1/banks' => Http::response([
                'errors' => [['title' => 'Unauthorized', 'detail' => 'Invalid API key']],
            ], 401),
        ]);

        $this->expectException(AnchorApiException::class);

        $this->provider->getBanks();
    }
}
