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
use Illuminate\Support\Facades\Http;
use Mockery;
use Tests\TestCase;

class AnchorOnboardingTest extends TestCase
{
    use RefreshDatabase;

    private AnchorOnboardingService $onboarding;

    protected function setUp(): void
    {
        parent::setUp();

        $this->onboarding = new AnchorOnboardingService(
            new AnchorProvider(new AnchorClient('https://api.sandbox.getanchor.co', 'test-key', 'webhook-token'))
        );
    }

    public function test_it_creates_an_anchor_deposit_account_and_deactivates_the_old_one(): void
    {
        $user = $this->verifiedUser();

        $old = VirtualAccount::create([
            'user_id' => $user->id,
            'provider' => 'monnify',
            'account_number' => '1111111111',
            'account_name' => $user->full_name,
            'bank_name' => 'Old Bank',
            'bank_code' => '999',
            'is_active' => true,
        ]);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/customers' => Http::response([
                'data' => ['id' => 'customer-1', 'type' => 'IndividualCustomer'],
            ]),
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

        $account = $this->onboarding->ensureDepositAccount($user);

        $this->assertSame('anchor', $account->provider);
        $this->assertSame('9876543210', $account->account_number);
        $this->assertSame('account-1', $account->provider_account_id);
        $this->assertSame('customer-1', $account->provider_customer_id);
        $this->assertSame('customer-1', $user->fresh()->anchor_customer_id);

        $this->assertFalse($old->fresh()->is_active);
    }

    public function test_it_refuses_to_create_an_account_before_kyc_is_verified(): void
    {
        $user = User::factory()->create([
            'kyc_status' => 'pending',
            'anchor_customer_id' => 'customer-1',
        ]);

        $this->expectException(\DomainException::class);

        $this->onboarding->ensureDepositAccount($user);
    }

    public function test_it_submits_kyc_and_marks_the_user_pending(): void
    {
        $user = User::factory()->create(['kyc_status' => 'none']);

        Http::fake([
            'api.sandbox.getanchor.co/api/v1/customers' => Http::response([
                'data' => ['id' => 'customer-1', 'type' => 'IndividualCustomer'],
            ]),
            'api.sandbox.getanchor.co/api/v1/customers/customer-1/verification/individual' => Http::response([
                'data' => ['type' => 'Verification', 'attributes' => ['message' => 'Pending review']],
            ]),
        ]);

        $this->onboarding->submitIndividualKyc($user, [
            'bvn' => '12345678901',
            'date_of_birth' => '1990-01-01',
            'gender' => 'female',
            'address_line_1' => '1 Example Street',
            'city' => 'Lagos',
            'state' => 'Lagos',
        ]);

        $user->refresh();

        $this->assertSame('pending', $user->kyc_status);
        $this->assertSame('TIER_2', $user->kyc_level);
        $this->assertSame('anchor', $user->kyc_provider);
        $this->assertSame('customer-1', $user->anchor_customer_id);
        $this->assertNotNull($user->kyc_submitted_at);
    }

    public function test_duplicate_deposits_are_credited_only_once(): void
    {
        $user = User::factory()->create();
        Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => 0,
            'saved_amount_kobo' => 0,
        ]);

        $service = new WalletService(
            Mockery::mock(StreakService::class),
            Mockery::mock(PaymentManager::class),
            Mockery::mock(AnchorOnboardingService::class),
        );

        $service->processDeposit($user, 50000, 'inbound-1', 'anchor');
        $service->processDeposit($user, 50000, 'inbound-1', 'anchor');

        $this->assertSame(50000, $user->wallet()->first()->total_balance_kobo);
        $this->assertSame(1, Transaction::where('provider_reference', 'inbound-1')->count());
    }

    public function test_failed_withdrawal_releases_the_reserved_funds(): void
    {
        $user = User::factory()->create();
        Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => 80000,
            'saved_amount_kobo' => 0,
        ]);

        $tx = Transaction::create([
            'user_id' => $user->id,
            'type' => 'withdrawal',
            'amount_kobo' => 20000,
            'status' => 'pending',
            'reference' => 'WDR-1',
            'provider' => 'anchor',
        ]);

        $service = new WalletService(
            Mockery::mock(StreakService::class),
            Mockery::mock(PaymentManager::class),
            Mockery::mock(AnchorOnboardingService::class),
        );

        $service->failWithdrawal($tx, 'declined');

        $this->assertSame(100000, $user->wallet()->first()->total_balance_kobo);
        $this->assertSame('failed', $tx->fresh()->status);
    }

    public function test_legacy_verified_user_is_downgraded_at_login_for_anchor_rekyc(): void
    {
        $user = User::factory()->create(['kyc_status' => 'verified']);

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertOk();

        $this->assertSame('none', $user->fresh()->kyc_status);
    }

    public function test_anchor_verified_user_keeps_verified_status_at_login(): void
    {
        $user = $this->verifiedUser();
        $user->forceFill(['anchor_customer_id' => 'customer-1'])->save();

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertOk();

        $this->assertSame('verified', $user->fresh()->kyc_status);
    }

    public function test_local_dev_stub_is_reused_even_when_anchor_customer_id_exists(): void
    {
        config(['kyc.enforce' => false]);

        $user = $this->verifiedUser();
        $user->forceFill(['kyc_status' => 'none', 'anchor_customer_id' => 'customer-1'])->save();

        Http::fake();

        $first = $this->onboarding->ensureDepositAccount($user);
        $second = $this->onboarding->ensureDepositAccount($user->fresh());

        $this->assertSame($first->id, $second->id);
        $this->assertSame('local-dev-'.$user->id, $second->provider_account_id);
        $this->assertSame('Daili Bank', $second->bank_name);
        $this->assertSame(1, VirtualAccount::where('user_id', $user->id)->count());

        Http::assertNothingSent();
    }

    private function verifiedUser(): User
    {
        return User::factory()->create([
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
