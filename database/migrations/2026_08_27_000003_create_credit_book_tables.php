<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('debtors', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('items')->nullable();
            $table->unsignedBigInteger('amount_kobo');
            $table->unsignedBigInteger('balance_kobo')->default(0);
            $table->date('due_date')->nullable();
            $table->enum('status', ['active', 'settled'])->default('active');
            $table->dateTime('settled_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'status']);
        });

        Schema::create('debtor_payments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('debtor_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('amount_kobo');
            $table->dateTime('paid_at');
            $table->string('method')->nullable();
            $table->string('note')->nullable();
            $table->timestamps();
            $table->index(['debtor_id']);
        });
    }
    public function down(): void {
        Schema::dropIfExists('debtor_payments');
        Schema::dropIfExists('debtors');
    }
};
