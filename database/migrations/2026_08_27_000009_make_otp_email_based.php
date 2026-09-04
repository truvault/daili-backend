<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('otp_codes', function (Blueprint $table) {
            $table->dropIndex(['phone', 'purpose', 'is_used']);
            $table->renameColumn('phone', 'email');
            $table->string('email', 255)->change();
        });

        Schema::table('otp_codes', function (Blueprint $table) {
            $table->index(['email', 'purpose', 'is_used']);
        });
    }

    public function down(): void
    {
        Schema::table('otp_codes', function (Blueprint $table) {
            $table->dropIndex(['email', 'purpose', 'is_used']);
            $table->renameColumn('email', 'phone');
            $table->string('phone', 15)->change();
        });

        Schema::table('otp_codes', function (Blueprint $table) {
            $table->index(['phone', 'purpose', 'is_used']);
        });
    }
};
