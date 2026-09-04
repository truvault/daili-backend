<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Email becomes the primary login key; phone becomes optional.
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone', 15)->nullable()->change();
            $table->string('email', 255)->nullable()->change();
        });

        // Ensure every existing user has a usable (unique) email for login.
        DB::statement("UPDATE users SET email = CONCAT('user-', REPLACE(phone, '', ''), '@daili.app') WHERE email IS NULL AND phone IS NOT NULL");
        DB::statement("UPDATE users SET email = CONCAT('user-', REPLACE(id, '-', ''), '@daili.app') WHERE email IS NULL");
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone', 15)->change();
        });
    }
};
