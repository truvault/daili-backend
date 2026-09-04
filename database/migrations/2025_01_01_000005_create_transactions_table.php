<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('goal_id')->nullable()->constrained('savings_goals')->nullOnDelete();
            $table->enum('type', ['deposit', 'withdrawal', 'save', 'unsave', 'auto_save']);
            $table->unsignedBigInteger('amount_kobo');
            $table->enum('status', ['pending', 'completed', 'failed'])->default('completed');
            $table->string('reference')->unique();         // Internal reference
            $table->string('provider_reference')->nullable()->index(); // Paystack/Flutterwave ref
            $table->enum('provider', ['paystack', 'flutterwave', 'internal'])->default('internal');
            $table->string('description')->nullable();
            $table->json('metadata')->nullable();           // Raw webhook payload etc.
            $table->timestamps();
            $table->index(['user_id', 'type', 'created_at']);
            $table->index(['user_id', 'status']);
        });
    }
    public function down(): void { Schema::dropIfExists('transactions'); }
};
