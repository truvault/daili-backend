<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('savings_goals', function (Blueprint $table) {
            $table->enum('lock_type', ['soft', 'hard'])->default('hard')->after('saved_amount_kobo');
            $table->timestamp('locked_at')->nullable()->after('lock_type');
            $table->date('lock_end_date')->nullable()->after('locked_at');
            $table->boolean('terms_accepted')->default(false)->after('lock_end_date');
            $table->timestamp('terms_accepted_at')->nullable()->after('terms_accepted');
        });
    }

    public function down(): void
    {
        Schema::table('savings_goals', function (Blueprint $table) {
            $table->dropColumn(['lock_type', 'locked_at', 'lock_end_date', 'terms_accepted', 'terms_accepted_at']);
        });
    }
};