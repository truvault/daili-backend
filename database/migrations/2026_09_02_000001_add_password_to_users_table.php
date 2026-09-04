<?php
// ============================================================
// 2026_09_02_000001_add_password_to_users_table.php
// Adds a password hash column so users can log in with
// email + password (primary), while keeping PIN as a secondary
// quick-login / in-app credential.
// ============================================================
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('password')->nullable()->after('pin_hash');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('password');
        });
    }
};
