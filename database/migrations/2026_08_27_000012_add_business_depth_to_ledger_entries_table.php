<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ledger_entries', function (Blueprint $table) {
            $table->string('entry_type')->nullable()->after('type');
            $table->unsignedBigInteger('quantity')->nullable()->after('cost_kobo');
            $table->unsignedBigInteger('unit_price_kobo')->nullable()->after('quantity');
            $table->string('stock_ref')->nullable()->after('unit_price_kobo');
        });
    }

    public function down(): void
    {
        Schema::table('ledger_entries', function (Blueprint $table) {
            $table->dropColumn(['entry_type', 'quantity', 'unit_price_kobo', 'stock_ref']);
        });
    }
};
