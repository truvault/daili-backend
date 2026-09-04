<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // On MySQL/MariaDB we can alter the column in place (no drop/recreate).
        // temp_lock_minutes / last_activity_at / notification_preferences are added by
        // earlier migrations (2026_04_16_120001 and 2026_04_24_000000).
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('users', function (Blueprint $table) {
                $table->string('preferred_language')->default('pidgin')->change();
            });
            return;
        }

        // Drop the old enum constraint (SQLite doesn't support altering enum)
        DB::statement('DROP TABLE IF EXISTS users_old');
        
        // Recreate users table with correct enum values
        Schema::create('users_new', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('full_name');
            $table->string('phone', 15)->unique();
            $table->string('email')->nullable()->unique();
            $table->string('pin_hash')->nullable();
            $table->string('kyc_status')->default('none');
            $table->string('bvn')->nullable();
            $table->string('nin')->nullable();
            $table->string('preferred_language')->default('pidgin');
            $table->string('fcm_token')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamp('phone_verified_at')->nullable();
            $table->integer('temp_lock_minutes')->default(0);
            $table->timestamp('last_activity_at')->nullable();
            $table->json('notification_preferences')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        // Copy data from old table
        DB::statement('INSERT INTO users_new (id, full_name, phone, email, pin_hash, kyc_status, bvn, nin, preferred_language, fcm_token, is_active, phone_verified_at, temp_lock_minutes, last_activity_at, notification_preferences, created_at, updated_at, deleted_at) 
            SELECT id, full_name, phone, email, pin_hash, kyc_status, bvn, nin, preferred_language, fcm_token, is_active, phone_verified_at, COALESCE(temp_lock_minutes, 0), last_activity_at, notification_preferences, created_at, updated_at, deleted_at FROM users');

        Schema::drop('users');
        Schema::rename('users_new', 'users');
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn(['temp_lock_minutes', 'last_activity_at', 'notification_preferences']);
            });
            return;
        }

        Schema::create('users_old', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('full_name');
            $table->string('phone', 15)->unique();
            $table->string('email')->nullable()->unique();
            $table->string('pin_hash')->nullable();
            $table->string('kyc_status')->default('none');
            $table->string('bvn')->nullable();
            $table->string('nin')->nullable();
            $table->string('preferred_language')->default('pidgin');
            $table->string('fcm_token')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamp('phone_verified_at')->nullable();
            $table->integer('temp_lock_minutes')->default(0);
            $table->timestamp('last_activity_at')->nullable();
            $table->json('notification_preferences')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        DB::statement('INSERT INTO users_old (id, full_name, phone, email, pin_hash, kyc_status, bvn, nin, preferred_language, fcm_token, is_active, phone_verified_at, temp_lock_minutes, last_activity_at, notification_preferences, created_at, updated_at, deleted_at) 
            SELECT id, full_name, phone, email, pin_hash, kyc_status, bvn, nin, preferred_language, fcm_token, is_active, phone_verified_at, temp_lock_minutes, last_activity_at, notification_preferences, created_at, updated_at, deleted_at FROM users');

        Schema::drop('users');
        Schema::rename('users_old', 'users');
    }
};