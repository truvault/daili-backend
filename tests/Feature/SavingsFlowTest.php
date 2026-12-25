<?php

namespace Tests\Feature;

use App\Models\SavingsGoal;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SavingsFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_savings_goal_can_be_created_funded_and_transferred_to_available(): void
    {
        $user = $this->verifiedUser();
        Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => 0,
            'saved_amount_kobo' => 0,
        ]);
        app(\App\Services\WalletService::class)->processDeposit($user, 100000, 'DAI-TEST-SAVINGS-DEPOSIT', 'anchor');

        Sanctum::actingAs($user);

        $goal = $this->postJson('/api/v1/goals', [
            'name' => 'Rent',
            'target_amount' => 500,
            'deadline' => now()->addMonth()->toDateString(),
            'lock_type' => 'soft',
        ])->assertCreated()->json('goal');

        $this->postJson('/api/v1/wallet/save', [
            'amount' => 200,
            'goal_id' => $goal['id'],
        ])->assertCreated()
            ->assertJsonPath('transaction.type', 'save')
            ->assertJsonPath('transaction.amount_kobo', 20000)
            ->assertJsonPath('wallet.saved_amount', 200)
            ->assertJsonPath('wallet.available_balance', 800)
            ->assertJsonPath('wallet.total_balance', 1000);

        $this->assertDatabaseHas('savings_goals', [
            'id' => $goal['id'],
            'saved_amount_kobo' => 20000,
            'status' => 'active',
        ]);

        $this->postJson('/api/v1/wallet/transfer', [
            'amount' => 100,
            'pin' => '123456',
            'source' => 'goal',
            'goal_id' => $goal['id'],
        ])->assertCreated()
            ->assertJsonPath('transaction.type', 'transfer')
            ->assertJsonPath('transaction.amount_kobo', 9850)
            ->assertJsonPath('wallet.saved_amount', 100)
            ->assertJsonPath('wallet.available_balance', 898.5)
            ->assertJsonPath('wallet.total_balance', 998.5);

        $this->assertDatabaseHas('savings_goals', [
            'id' => $goal['id'],
            'saved_amount_kobo' => 10000,
        ]);

        $wallet = $user->wallet()->first();
        $this->assertSame(99850, $wallet->total_balance_kobo);
        $this->assertSame(10000, $wallet->saved_amount_kobo);
        $this->assertSame(89850, $wallet->available_balance_kobo);
        $this->assertSame(3, $user->transactions()->count());
        $this->assertSame(100000, app(\App\Services\WalletService::class)->anchorLedgerKobo($user)['balance_kobo']);
        $this->assertSame(0, $user->transactions()->where('provider', 'anchor')->where('type', 'save')->count());
        $this->assertSame(0, $user->transactions()->where('type', 'transfer')->where('provider', 'anchor')->count());
    }

    public function test_local_dev_stub_account_cannot_be_used_for_anchor_wire(): void
    {
        $user = $this->verifiedUser();
        Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => 100000,
            'saved_amount_kobo' => 0,
        ]);
        $stub = \App\Models\VirtualAccount::create([
            'user_id' => $user->id,
            'provider' => 'anchor',
            'account_number' => '0000000000',
            'account_name' => $user->full_name,
            'bank_name' => 'Daili Bank',
            'bank_code' => '000',
            'provider_account_id' => 'local-dev-'.$user->id,
            'provider_status' => 'ACTIVE',
            'is_active' => true,
            'metadata' => ['local_kyc_bypass' => true],
        ]);

        $driver = \Mockery::mock(\App\Services\Payment\PaymentProviderInterface::class);
        $driver->shouldReceive('resolveAccount')->once()->andReturn([
            'account_number' => '0123456789',
            'account_name' => 'Test Account',
            'bank_code' => '000001',
            'bank_name' => 'Test Bank',
        ]);
        $manager = \Mockery::mock(\App\Services\Payment\PaymentManager::class);
        $manager->shouldReceive('driver')->andReturn($driver);
        $onboarding = \Mockery::mock(\App\Services\Payment\Anchor\AnchorOnboardingService::class);
        $onboarding->shouldReceive('ensureDepositAccount')->with($user)->andReturn($stub);

        $service = new \App\Services\WalletService(
            \Mockery::mock(\App\Services\StreakService::class),
            $manager,
            $onboarding,
        );

        $this->expectException(\DomainException::class);
        $this->expectExceptionMessage('Your payment account is not ready yet. Please complete verification or try again shortly.');

        $service->initiateWithdrawal($user, 10000, [
            'account_number' => '0123456789',
            'bank_code' => '000001',
            'account_name' => 'Test Account',
        ]);
    }

    public function test_unverified_user_cannot_save(): void
    {
        $user = User::factory()->create([
            'kyc_status' => 'none',
            'pin_hash' => Hash::make('123456'),
        ]);
        Wallet::create([
            'user_id' => $user->id,
            'total_balance_kobo' => 100000,
            'saved_amount_kobo' => 0,
        ]);
        $goal = SavingsGoal::create([
            'user_id' => $user->id,
            'name' => 'Rent',
            'target_amount_kobo' => 50000,
            'saved_amount_kobo' => 0,
            'lock_type' => 'soft',
            'locked_at' => now(),
            'lock_end_date' => now()->addMonth(),
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/v1/wallet/save', [
            'amount' => 100,
            'goal_id' => $goal->id,
        ])->assertForbidden()
            ->assertJsonPath('kyc_required', true);

        $this->assertDatabaseHas('savings_goals', [
            'id' => $goal->id,
            'saved_amount_kobo' => 0,
        ]);
    }

    private function verifiedUser(): User
    {
        return User::factory()->create([
            'kyc_status' => 'verified',
            'pin_hash' => Hash::make('123456'),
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
