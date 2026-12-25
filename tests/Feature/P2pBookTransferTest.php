<?php

namespace Tests\Feature;

use App\Models\Transaction;
use App\Models\User;
use App\Models\VirtualAccount;
use App\Models\Wallet;
use App\Services\Payment\Anchor\AnchorClient;
use App\Services\Payment\Anchor\AnchorOnboardingService;
use App\Services\Payment\Anchor\AnchorProvider;
use App\Services\Payment\PaymentManager;
use App\Services\StreakService;
use App\Services\WalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Mockery;
use Tests\TestCase;

class P2pBookTransferTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_mirrors_internal_sends_with_an_anchor_book_transfer(): void
    {
        $sender = $this->verifiedUser('sender@example.com');
        $recipient = $this->verifiedUser('recipient@example.com');

        Wallet::create([
            'user_id' => $sender->id,
            'total_balance_kobo' => 100000,
            'saved_amount_kobo' => 0,
        ]);
        Wallet::create([
            'user_id' => $recipient->id,
            'total_balance_kobo' => 0,
            'saved_amount_kobo' => 0,
        ]);

        Http::fake(function (Request $request) use ($sender) {
            $url = $request->url();

            if (str_ends_with($url, '/api/v1/customers')) {
                $email = $request['data']['attributes']['email'] ?? '';
                $id = $email === $sender->email ? 'customer-sender' : 'customer-recipient';

                return Http::response(['data' => ['id' => $id, 'type' => 'IndividualCustomer']]);
            }

            if (str_ends_with($url, '/api/v1/accounts')) {
                $customerId = $request['data']['relationships']['customer']['data']['id'] ?? '';
                $id = $customerId === 'customer-sender' ? 'account-sender' : 'account-recipient';

                return Http::response([
                    'data' => [
                        'id' => $id,
                        'type' => 'DepositAccount',
                        'attributes' => [
                            'status' => 'ACTIVE',
                            'accountName' => 'Test User',
                            'bank' => ['name' => 'Anchor Bank', 'nipCode' => '000001'],
                        ],
                    ],
                ]);
            }

            if (str_contains($url, '/api/v1/account-numbers')) {
                parse_str(parse_url($url, PHP_URL_QUERY) ?? '', $query);
                $number = ($query['AccountId'] ?? '') === 'account-sender' ? '1111111111' : '2222222222';

                return Http::response([
                    'data' => [[
                        'id' => 'number-'.$number,
                        'type' => 'AccountNumber',
                        'attributes' => [
                            'accountNumber' => $number,
                            'accountName' => 'Test User',
                            'isDefault' => true,
                            'status' => 'ACTIVE',
                            'bank' => ['name' => 'Anchor Bank', 'nipCode' => '000001'],
                        ],
                    ]],
                ]);
            }

            if (str_ends_with($url, '/api/v1/transfers')) {
                return Http::response([
                    'data' => [
                        'id' => 'transfer-1',
                        'type' => 'BookTransfer',
                        'attributes' => [
                            'status' => 'SUCCESSFUL',
                            'amount' => 100000,
                            'reference' => 'p2p-ref',
                        ],
                    ],
                ]);
            }

            return Http::response([], 404);
        });

        $provider = new AnchorProvider(new AnchorClient('https://api.sandbox.getanchor.co', 'test-key', 'token'));
        $manager = Mockery::mock(PaymentManager::class);
        $manager->shouldReceive('driver')->with('anchor')->andReturn($provider);

        $service = new WalletService(
            Mockery::mock(StreakService::class),
            $manager,
            new AnchorOnboardingService($provider),
        );

        $tx = $service->sendToUser($sender, $recipient, 10000, 'wallet');

        $this->assertSame('anchor', $tx->provider);
        $this->assertSame(90000, $sender->wallet()->first()->total_balance_kobo);
        $this->assertSame(10000, $recipient->wallet()->first()->total_balance_kobo);
        $this->assertSame(1, Transaction::where('user_id', $recipient->id)->where('type', 'deposit')->count());

        Http::assertSent(function (Request $request) {
            if (! str_ends_with($request->url(), '/api/v1/transfers')) {
                return false;
            }

            $relationships = $request['data']['relationships'];

            return $request['data']['type'] === 'BookTransfer'
                && $relationships['account']['data']['id'] === 'account-sender'
                && $relationships['destinationAccount']['data']['id'] === 'account-recipient';
        });
    }

    public function test_it_charges_savings_outflow_fee_without_inflating_sender_balance(): void
    {
        config()->set('services.anchor.platform_account_id', 'account-platform');

        $sender = $this->verifiedUser('saver@example.com');
        $recipient = $this->verifiedUser('receiver@example.com');

        Wallet::create([
            'user_id' => $sender->id,
            'total_balance_kobo' => 100000,
            'saved_amount_kobo' => 100000,
        ]);
        Wallet::create([
            'user_id' => $recipient->id,
            'total_balance_kobo' => 0,
            'saved_amount_kobo' => 0,
        ]);

        $onboarding = Mockery::mock(AnchorOnboardingService::class);
        $onboarding->shouldReceive('ensureDepositAccount')->with($sender)
            ->andReturn(new VirtualAccount(['provider_account_id' => 'account-sender']));
        $onboarding->shouldReceive('ensureDepositAccount')->with($recipient)
            ->andReturn(new VirtualAccount(['provider_account_id' => 'account-recipient']));

        $provider = Mockery::mock(AnchorProvider::class);
        $provider->shouldReceive('initiateBookTransfer')
            ->once()
            ->with(Mockery::on(fn (array $data) => $data['amount_kobo'] === 9900 && $data['destination_account_id'] === 'account-recipient'))
            ->andReturn(['status' => 'success', 'provider_reference' => 'transfer-ref']);
        $provider->shouldReceive('initiateBookTransfer')
            ->once()
            ->with(Mockery::on(fn (array $data) => $data['amount_kobo'] === 100 && $data['destination_account_id'] === 'account-platform'))
            ->andReturn(['status' => 'success', 'provider_reference' => 'fee-ref']);

        $manager = Mockery::mock(PaymentManager::class);
        $manager->shouldReceive('driver')->with('anchor')->andReturn($provider);

        $service = new WalletService(Mockery::mock(StreakService::class), $manager, $onboarding);

        $service->sendToUser($sender, $recipient, 10000, 'saved');

        $senderWallet = $sender->wallet()->first();
        $this->assertSame(90000, $senderWallet->total_balance_kobo);
        $this->assertSame(90000, $senderWallet->saved_amount_kobo);
        $this->assertSame(0, $senderWallet->available_balance_kobo);
        $this->assertSame(9900, $recipient->wallet()->first()->total_balance_kobo);
    }

    public function test_user_to_user_transfer_works_over_api_with_internal_rail(): void
    {
        config()->set('kyc.enforce', false);

        $sender = $this->verifiedUser('api-sender@example.com');
        $sender->forceFill(['pin_hash' => \Illuminate\Support\Facades\Hash::make('123456')])->save();
        $recipient = $this->verifiedUser('api-recipient@example.com');

        Wallet::create([
            'user_id' => $sender->id,
            'total_balance_kobo' => 50000,
            'saved_amount_kobo' => 0,
        ]);
        Wallet::create([
            'user_id' => $recipient->id,
            'total_balance_kobo' => 0,
            'saved_amount_kobo' => 0,
        ]);

        $this->actingAs($sender, 'sanctum')
            ->postJson('/api/v1/wallet/send', [
                'amount' => 250,
                'pin' => '123456',
                'recipient' => $recipient->email,
                'source' => 'wallet',
            ])
            ->assertCreated()
            ->assertJsonPath('message', 'Sent successfully.');

        $this->assertSame(25000, $sender->wallet()->first()->total_balance_kobo);
        $this->assertSame(25000, $recipient->wallet()->first()->total_balance_kobo);
    }

    private function verifiedUser(string $email): User
    {
        return User::factory()->create([
            'email' => $email,
            'kyc_status' => 'verified',
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'female',
            'address_line_1' => '1 Example Street',
            'city' => 'Lagos',
            'state' => 'Lagos',
            'country' => 'NG',
        ]);
    }
}
