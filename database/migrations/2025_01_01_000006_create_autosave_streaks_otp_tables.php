<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('auto_save_configs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignUuid('goal_id')->nullable()->constrained('savings_goals')->nullOnDelete();
            $table->unsignedBigInteger('daily_amount_kobo');
            $table->boolean('is_active')->default(true);
            $table->timestamp('last_run_at')->nullable();
            $table->timestamp('next_run_at')->nullable();
            $table->timestamps();
        });

        Schema::create('streaks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('current_streak')->default(0);
            $table->unsignedInteger('longest_streak')->default(0);
            $table->date('last_saved_date')->nullable();
            $table->timestamps();
        });

        Schema::create('otp_codes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('phone', 15);
            $table->string('code', 6);
            $table->enum('purpose', ['registration', 'login', 'withdrawal']);
            $table->boolean('is_used')->default(false);
            $table->timestamp('expires_at');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamps();
            $table->index(['phone', 'purpose', 'is_used']);
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('otp_codes');
        Schema::dropIfExists('streaks');
        Schema::dropIfExists('auto_save_configs');
    }
};
