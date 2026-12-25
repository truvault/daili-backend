<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('transactions', function (Blueprint $table) {
                $table->enum('type', [
                    'deposit', 'withdrawal', 'save', 'unsave', 'auto_save', 'transfer', 'reversal', 'vtu',
                ])->change();
            });

            return;
        }

        DB::statement("ALTER TABLE transactions MODIFY `type` ENUM('deposit','withdrawal','save','unsave','auto_save','transfer','reversal','vtu') NOT NULL");
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('transactions', function (Blueprint $table) {
                $table->enum('type', [
                    'deposit', 'withdrawal', 'save', 'unsave', 'auto_save', 'transfer', 'reversal',
                ])->change();
            });

            return;
        }

        DB::statement("ALTER TABLE transactions MODIFY `type` ENUM('deposit','withdrawal','save','unsave','auto_save','transfer','reversal') NOT NULL");
    }
};
