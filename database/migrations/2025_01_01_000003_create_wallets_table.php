<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('wallets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained()->cascadeOnDelete();
            // Stored in kobo (smallest unit) to avoid float issues
            $table->unsignedBigInteger('total_balance_kobo')->default(0);
            $table->unsignedBigInteger('saved_amount_kobo')->default(0);
            // available = total - saved (computed, never stored)
            $table->timestamps();
        });
    }
    public function down(): void { Schema::dropIfExists('wallets'); }
};
