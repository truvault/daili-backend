<?php
// ============================================================
// 2026_09_02_000002_add_inventory_lots_and_cogs_layers.php
// Adds cost-layer (FIFO lot) support to inventory:
//   - inventory_lots table (frozen unit costs per purchase/lot)
//   - inventory_movements gains unit_cost_kobo, unit_price_kobo,
//     lot_id, and an extended 'type' enum (adds 'opening', 'stock_out')
//   - ledger_entries gains lot_id so sales can be traced to a lot
// This is the backbone for frozen (historical) COGS: a sale entry's
// cost_kobo is captured at sale time and never recomputed from the
// item's current cost_price.
// ============================================================
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('inventory_lots', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('item_id')->constrained('inventory_items')->cascadeOnDelete();
            $table->unsignedInteger('qty_remaining')->default(0);
            $table->unsignedBigInteger('unit_cost_kobo')->default(0);
            $table->timestamp('purchased_at')->nullable();
            $table->string('note')->nullable();
            $table->timestamps();
            $table->index(['item_id', 'qty_remaining']);
        });

        Schema::table('inventory_movements', function (Blueprint $table) {
            // Extend type enum to include opening stock and stock write-offs.
            if (DB::getDriverName() !== 'sqlite') {
                $table->enum('type', ['restock', 'sale', 'adjustment', 'opening', 'stock_out'])->change();
            }
            $table->foreignUuid('lot_id')->nullable()->after('ledger_entry_id')
                ->constrained('inventory_lots')->nullOnDelete();
            $table->unsignedBigInteger('unit_cost_kobo')->nullable()->after('qty_delta');
            $table->unsignedBigInteger('unit_price_kobo')->nullable()->after('unit_cost_kobo');
        });

        Schema::table('ledger_entries', function (Blueprint $table) {
            $table->foreignUuid('lot_id')->nullable()->after('stock_ref')
                ->constrained('inventory_lots')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('ledger_entries', function (Blueprint $table) {
            $table->dropForeign(['lot_id']);
            $table->dropColumn('lot_id');
        });

        Schema::table('inventory_movements', function (Blueprint $table) {
            $table->dropForeign(['lot_id']);
            $table->dropColumn(['lot_id', 'unit_cost_kobo', 'unit_price_kobo']);
            if (DB::getDriverName() !== 'sqlite') {
                $table->enum('type', ['restock', 'sale', 'adjustment'])->change();
            }
        });

        Schema::dropIfExists('inventory_lots');
    }
};
