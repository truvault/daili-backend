<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('business_profiles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('business_name');
            $table->string('business_type')->nullable(); // store, market, kiosk, etc.
            $table->string('currency', 8)->default('NGN');
            $table->string('location')->nullable();
            $table->timestamps();
        });
    }
    public function down(): void { Schema::dropIfExists('business_profiles'); }
};
