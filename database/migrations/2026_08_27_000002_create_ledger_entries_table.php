<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('ledger_entries', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->enum('type', ['sale', 'expense', 'stock']);
            $table->string('label');
            $table->unsignedBigInteger('amount_kobo');
            $table->string('category')->nullable();      // auto-suggested category
            $table->dateTime('entry_date')->default(now());
            $table->text('note')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'entry_date']);
            $table->index(['user_id', 'type']);
        });
    }
    public function down(): void { Schema::dropIfExists('ledger_entries'); }
};
