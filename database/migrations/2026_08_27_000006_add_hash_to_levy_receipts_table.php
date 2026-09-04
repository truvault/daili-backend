<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('levy_receipts', function (Blueprint $table) {
            $table->string('verification_hash')->nullable()->after('reference_code');
        });
    }

    public function down(): void
    {
        Schema::table('levy_receipts', function (Blueprint $table) {
            $table->dropColumn('verification_hash');
        });
    }
};
