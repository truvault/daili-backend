<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('inventory_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('sku')->nullable();
            $table->string('unit')->nullable();
            $table->unsignedBigInteger('cost_price_kobo')->default(0);
            $table->unsignedBigInteger('sale_price_kobo')->nullable();
            $table->unsignedInteger('quantity')->default(0);
            $table->unsignedInteger('low_stock_threshold')->default(5);
            $table->string('stock_ref')->nullable()->index();
            $table->timestamps();
            $table->index(['user_id', 'quantity']);
        });

        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('item_id')->constrained('inventory_items')->cascadeOnDelete();
            $table->enum('type', ['restock', 'sale', 'adjustment']);
            $table->integer('qty_delta');
            $table->unsignedInteger('balance_after')->default(0);
            $table->foreignUuid('ledger_entry_id')->nullable()->constrained('ledger_entries')->nullOnDelete();
            $table->string('note')->nullable();
            $table->timestamps();
            $table->index(['item_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('inventory_items');
    }
};
