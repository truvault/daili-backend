<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('levy_receipts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('reference_code')->unique();
            $table->unsignedBigInteger('amount_kobo')->nullable();
            $table->string('demander')->nullable();
            $table->string('location')->nullable();
            $table->dateTime('paid_at')->default(now());
            $table->timestamps();
        });

        Schema::create('levy_incidents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('amount_kobo');
            $table->string('demander')->nullable();
            $table->string('location')->nullable();
            $table->boolean('is_anonymous')->default(true);
            $table->dateTime('incident_at')->default(now());
            $table->timestamps();
            $table->index(['location', 'incident_at']);
        });
    }
    public function down(): void {
        Schema::dropIfExists('levy_incidents');
        Schema::dropIfExists('levy_receipts');
    }
};
