<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('debtors', function (Blueprint $table) {
            $table->string('phone')->nullable()->after('name');
            $table->unsignedInteger('reminder_count')->default(0)->after('due_date');
            $table->dateTime('last_reminded_at')->nullable()->after('reminder_count');
        });
    }

    public function down(): void
    {
        Schema::table('debtors', function (Blueprint $table) {
            $table->dropColumn(['phone', 'reminder_count', 'last_reminded_at']);
        });
    }
};
