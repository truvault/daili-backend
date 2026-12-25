<?php

use App\Support\Permissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('key')->unique();
            $table->string('name');
            $table->boolean('is_system')->default(true);
            $table->timestamps();
        });

        Schema::create('permissions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('key')->unique();
            $table->string('name');
            $table->string('group');
            $table->timestamps();
        });

        Schema::create('role_permissions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('role_id')->constrained('roles')->cascadeOnDelete();
            $table->foreignUuid('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['role_id', 'permission_id']);
        });

        Schema::create('membership_permissions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('membership_id')->constrained('business_memberships')->cascadeOnDelete();
            $table->foreignUuid('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->string('effect')->default('allow');
            $table->timestamps();
            $table->unique(['membership_id', 'permission_id']);
        });

        $now = now();
        $permissionIds = [];

        foreach (Permissions::catalogue() as $key => $meta) {
            $id = (string) Str::uuid();
            $permissionIds[$key] = $id;
            DB::table('permissions')->insert([
                'id' => $id,
                'key' => $key,
                'name' => $meta['name'],
                'group' => $meta['group'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        foreach (Permissions::roles() as $roleKey => $label) {
            $roleId = (string) Str::uuid();
            DB::table('roles')->insert([
                'id' => $roleId,
                'key' => $roleKey,
                'name' => $label,
                'is_system' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            foreach (Permissions::roleDefaults()[$roleKey] ?? [] as $permissionKey) {
                DB::table('role_permissions')->insert([
                    'id' => (string) Str::uuid(),
                    'role_id' => $roleId,
                    'permission_id' => $permissionIds[$permissionKey],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('membership_permissions');
        Schema::dropIfExists('role_permissions');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
    }
};
