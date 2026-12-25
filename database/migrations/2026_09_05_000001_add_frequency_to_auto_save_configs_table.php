<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('auto_save_configs', function (Blueprint $table) {
            $table->string('frequency', 10)->default('daily')->after('goal_id');
        });
    }

    public function down(): void
    {
        Schema::table('auto_save_configs', function (Blueprint $table) {
            $table->dropColumn('frequency');
        });
    }
};