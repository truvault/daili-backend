<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** @var list<string> */
    private array $tables = [
        'ledger_entries',
        'inventory_items',
        'inventory_lots',
        'inventory_movements',
        'debtors',
        'debtor_payments',
        'levy_receipts',
        'levy_incidents',
    ];

    public function up(): void
    {
        foreach ($this->tables as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->uuid('business_id')->nullable()->index();
                $table->uuid('location_id')->nullable()->index();
                $table->uuid('recorded_by_user_id')->nullable()->index();
            });
        }

        Schema::table('ledger_entries', function (Blueprint $table) {
            $table->string('idempotency_key', 80)->nullable();
            $table->index(['business_id', 'location_id', 'entry_date'], 'ledger_scope_date_index');
            $table->unique(['business_id', 'idempotency_key'], 'ledger_idempotency_unique');
        });

        Schema::table('inventory_items', function (Blueprint $table) {
            $table->index(['business_id', 'location_id', 'quantity'], 'inventory_scope_qty_index');
        });

        Schema::table('business_profiles', function (Blueprint $table) {
            $table->uuid('business_id')->nullable()->index();
        });

        if (DB::getDriverName() !== 'sqlite') {
            foreach ($this->tables as $name) {
                Schema::table($name, function (Blueprint $table) {
                    $table->foreign('business_id')->references('id')->on('businesses')->nullOnDelete();
                    $table->foreign('location_id')->references('id')->on('business_locations')->nullOnDelete();
                    $table->foreign('recorded_by_user_id')->references('id')->on('users')->nullOnDelete();
                });
            }

            Schema::table('business_profiles', function (Blueprint $table) {
                $table->foreign('business_id')->references('id')->on('businesses')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('business_profiles', function (Blueprint $table) {
                $table->dropForeign(['business_id']);
            });

            foreach ($this->tables as $name) {
                Schema::table($name, function (Blueprint $table) {
                    $table->dropForeign(['business_id']);
                    $table->dropForeign(['location_id']);
                    $table->dropForeign(['recorded_by_user_id']);
                });
            }
        }

        Schema::table('business_profiles', function (Blueprint $table) {
            $table->dropColumn('business_id');
        });

        Schema::table('inventory_items', function (Blueprint $table) {
            $table->dropIndex('inventory_scope_qty_index');
        });

        Schema::table('ledger_entries', function (Blueprint $table) {
            $table->dropUnique('ledger_idempotency_unique');
            $table->dropIndex('ledger_scope_date_index');
            $table->dropColumn('idempotency_key');
        });

        foreach ($this->tables as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn(['business_id', 'location_id', 'recorded_by_user_id']);
            });
        }
    }
};
