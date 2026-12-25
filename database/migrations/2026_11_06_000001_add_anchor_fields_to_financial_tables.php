<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'anchor_customer_id')) {
                $table->string('anchor_customer_id')->nullable()->unique();
            }
            if (! Schema::hasColumn('users', 'kyc_provider')) {
                $table->string('kyc_provider', 20)->nullable();
            }
            if (! Schema::hasColumn('users', 'kyc_level')) {
                $table->string('kyc_level', 20)->nullable();
            }
            if (! Schema::hasColumn('users', 'kyc_submitted_at')) {
                $table->timestamp('kyc_submitted_at')->nullable();
            }
            if (! Schema::hasColumn('users', 'kyc_verified_at')) {
                $table->timestamp('kyc_verified_at')->nullable();
            }
            if (! Schema::hasColumn('users', 'kyc_rejection_reason')) {
                $table->text('kyc_rejection_reason')->nullable();
            }
            if (! Schema::hasColumn('users', 'date_of_birth')) {
                $table->date('date_of_birth')->nullable();
            }
            if (! Schema::hasColumn('users', 'gender')) {
                $table->string('gender', 10)->nullable();
            }
            if (! Schema::hasColumn('users', 'address_line_1')) {
                $table->string('address_line_1')->nullable();
            }
            if (! Schema::hasColumn('users', 'address_line_2')) {
                $table->string('address_line_2')->nullable();
            }
            if (! Schema::hasColumn('users', 'city')) {
                $table->string('city', 100)->nullable();
            }
            if (! Schema::hasColumn('users', 'state')) {
                $table->string('state', 100)->nullable();
            }
            if (! Schema::hasColumn('users', 'postal_code')) {
                $table->string('postal_code', 20)->nullable();
            }
            if (! Schema::hasColumn('users', 'country')) {
                $table->string('country', 2)->nullable()->default('NG');
            }
        });

        Schema::table('virtual_accounts', function (Blueprint $table) {
            if (! Schema::hasColumn('virtual_accounts', 'provider_account_id')) {
                $table->string('provider_account_id')->nullable()->unique();
            }
            if (! Schema::hasColumn('virtual_accounts', 'provider_customer_id')) {
                $table->string('provider_customer_id')->nullable()->index();
            }
            if (! Schema::hasColumn('virtual_accounts', 'provider_bank_id')) {
                $table->string('provider_bank_id')->nullable();
            }
            if (! Schema::hasColumn('virtual_accounts', 'provider_status')) {
                $table->string('provider_status', 30)->nullable();
            }
            if (! Schema::hasColumn('virtual_accounts', 'metadata')) {
                $table->json('metadata')->nullable();
            }
        });

        Schema::table('transactions', function (Blueprint $table) {
            if (! Schema::hasColumn('transactions', 'reversal_of_id')) {
                $table->uuid('reversal_of_id')->nullable()->index();
            }
            if (! Schema::hasColumn('transactions', 'reversal_reason')) {
                $table->string('reversal_reason')->nullable();
            }
            if (! Schema::hasColumn('transactions', 'idempotency_key')) {
                $table->string('idempotency_key')->nullable()->unique();
            }
        });

        Schema::table('bank_accounts', function (Blueprint $table) {
            if (! Schema::hasColumn('bank_accounts', 'provider_counterparty_id')) {
                $table->string('provider_counterparty_id')->nullable()->index();
            }
            if (! Schema::hasColumn('bank_accounts', 'verified_at')) {
                $table->timestamp('verified_at')->nullable();
            }
        });

        $this->alterProviderEnums();

        Schema::table('virtual_accounts', function (Blueprint $table) {
            $table->index('provider_reference');
        });
    }

    public function down(): void
    {
        Schema::table('virtual_accounts', function (Blueprint $table) {
            $table->dropIndex(['provider_reference']);
        });

        $this->restoreProviderEnums();

        Schema::table('bank_accounts', function (Blueprint $table) {
            $table->dropIndex(['provider_counterparty_id']);
            $table->dropColumn(['provider_counterparty_id', 'verified_at']);
        });

        Schema::table('transactions', function (Blueprint $table) {
            $table->dropUnique(['idempotency_key']);
            $table->dropIndex(['reversal_of_id']);
            $table->dropColumn(['reversal_of_id', 'reversal_reason', 'idempotency_key']);
        });

        Schema::table('virtual_accounts', function (Blueprint $table) {
            $table->dropUnique(['provider_account_id']);
            $table->dropIndex(['provider_customer_id']);
            $table->dropColumn(['provider_account_id', 'provider_customer_id', 'provider_bank_id', 'provider_status', 'metadata']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['anchor_customer_id']);
            $table->dropColumn([
                'anchor_customer_id', 'kyc_provider', 'kyc_level', 'kyc_submitted_at',
                'kyc_verified_at', 'kyc_rejection_reason', 'date_of_birth', 'gender',
                'address_line_1', 'address_line_2', 'city', 'state', 'postal_code', 'country',
            ]);
        });
    }

    private function alterProviderEnums(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('transactions', function (Blueprint $table) {
                $table->enum('provider', ['paystack', 'flutterwave', 'internal', 'monnify', 'anchor'])
                    ->default('internal')
                    ->change();
                $table->enum('status', ['pending', 'completed', 'failed', 'reversed'])
                    ->default('completed')
                    ->change();
                $table->enum('type', ['deposit', 'withdrawal', 'save', 'unsave', 'auto_save', 'transfer', 'reversal'])
                    ->change();
            });

            Schema::table('virtual_accounts', function (Blueprint $table) {
                $table->enum('provider', ['paystack', 'flutterwave', 'monnify', 'anchor'])->change();
            });

            return;
        }

        DB::statement("ALTER TABLE transactions MODIFY `provider` ENUM('paystack','flutterwave','internal','monnify','anchor') NOT NULL DEFAULT 'internal'");
        DB::statement("ALTER TABLE transactions MODIFY `status` ENUM('pending','completed','failed','reversed') NOT NULL DEFAULT 'completed'");
        DB::statement("ALTER TABLE transactions MODIFY `type` ENUM('deposit','withdrawal','save','unsave','auto_save','transfer','reversal') NOT NULL");
        DB::statement("ALTER TABLE virtual_accounts MODIFY `provider` ENUM('paystack','flutterwave','monnify','anchor') NOT NULL");
    }

    private function restoreProviderEnums(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('transactions', function (Blueprint $table) {
                $table->enum('provider', ['paystack', 'flutterwave', 'internal', 'monnify'])
                    ->default('internal')
                    ->change();
                $table->enum('status', ['pending', 'completed', 'failed'])
                    ->default('completed')
                    ->change();
                $table->enum('type', ['deposit', 'withdrawal', 'save', 'unsave', 'auto_save', 'transfer'])
                    ->change();
            });

            Schema::table('virtual_accounts', function (Blueprint $table) {
                $table->enum('provider', ['paystack', 'flutterwave', 'monnify'])->change();
            });

            return;
        }

        DB::statement("ALTER TABLE transactions MODIFY `provider` ENUM('paystack','flutterwave','internal','monnify') NOT NULL DEFAULT 'internal'");
        DB::statement("ALTER TABLE transactions MODIFY `status` ENUM('pending','completed','failed') NOT NULL DEFAULT 'completed'");
        DB::statement("ALTER TABLE transactions MODIFY `type` ENUM('deposit','withdrawal','save','unsave','auto_save','transfer') NOT NULL");
        DB::statement("ALTER TABLE virtual_accounts MODIFY `provider` ENUM('paystack','flutterwave','monnify') NOT NULL");
    }
};
