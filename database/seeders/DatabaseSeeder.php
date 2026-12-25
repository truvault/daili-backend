<?php

namespace Database\Seeders;

use App\Models\{AutoSaveConfig, SavingsGoal, Streak, Transaction, User, VirtualAccount, Wallet};
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\{Hash, Schema};
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('testing')) {
            return;
        }

        // Delete existing users (cascade will delete related)
        $users = User::all();
        foreach ($users as $user) {
            $user->delete();
        }

        $user = User::create([
            'full_name'          => 'Adaeze Okafor',
            'phone'              => '08012345678',
            'pin_hash'           => Hash::make('123456'),
            'preferred_language' => 'pidgin',
            'kyc_status'         => 'verified',
            'phone_verified_at'  => now(),
        ]);

        Wallet::create([
            'user_id'             => $user->id,
            'total_balance_kobo'  => 2_450_000, // ₦24,500
            'saved_amount_kobo'   =>   920_000, // ₦9,200
        ]);

        Streak::create([
            'user_id'         => $user->id,
            'current_streak'  => 12,
            'longest_streak'  => 21,
            'last_saved_date' => now()->toDateString(),
        ]);

        SavingsGoal::create([
            'user_id'            => $user->id,
            'name'               => 'Rent',
            'target_amount_kobo' => 3_000_000, // ₦30,000
            'saved_amount_kobo'  => 2_160_000, // ₦21,600
            'deadline'           => now()->addDays(12),
            'status'             => 'active',
        ]);

        SavingsGoal::create([
            'user_id'            => $user->id,
            'name'               => 'Business capital',
            'target_amount_kobo' => 5_000_000, // ₦50,000
            'saved_amount_kobo'  => 1_900_000, // ₦19,000
            'status'             => 'active',
        ]);

        AutoSaveConfig::create([
            'user_id'           => $user->id,
            'daily_amount_kobo' => 50_000, // ₦500
            'is_active'         => true,
            'next_run_at'       => now()->addDay()->setHour(7)->setMinute(0),
        ]);

        VirtualAccount::create([
            'user_id'        => $user->id,
            'provider'       => 'anchor',
            'account_number' => '9012345678',
            'account_name'   => 'DAILI/ADAEZE OKAFOR',
            'bank_name'      => 'Anchor Bank',
            'bank_code'      => '000',
            'is_active'      => true,
        ]);

        // Add some transactions
        Transaction::create([
            'user_id'      => $user->id,
            'type'        => 'deposit',
            'amount_kobo' => 100_000,
            'description' => 'Bank transfer from GTBank',
            'reference'  => 'TXN' . Str::random(10),
            'status'      => 'completed',
        ]);

        Transaction::create([
            'user_id'      => $user->id,
            'type'        => 'save',
            'amount_kobo' => 50_000,
            'description' => 'Saved to Rent goal',
            'reference'  => 'TXN' . Str::random(10),
            'status'     => 'completed',
        ]);

        Transaction::create([
            'user_id'      => $user->id,
            'type'        => 'deposit',
            'amount_kobo' => 80_000,
            'description' => 'Bank transfer from First Bank',
            'reference'  => 'TXN' . Str::random(10),
            'status'      => 'completed',
        ]);

        Transaction::create([
            'user_id'      => $user->id,
            'type'        => 'save',
            'amount_kobo' => 30_000,
            'description' => 'Saved to Business capital',
            'reference'  => 'TXN' . Str::random(10),
            'status'     => 'completed',
        ]);

        Transaction::create([
            'user_id'      => $user->id,
            'type'        => 'withdrawal',
            'amount_kobo' => 10_000,
            'description' => 'Withdrawal to 9012345678',
            'reference'  => 'TXN' . Str::random(10),
            'status'      => 'completed',
        ]);

        $this->command->info('Demo user created: phone=08012345678  PIN=123456');
    }
}
