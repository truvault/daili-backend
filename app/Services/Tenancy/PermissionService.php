<?php

namespace App\Services\Tenancy;

use App\Models\BusinessMembership;
use App\Models\Role;
use App\Support\Permissions;

class PermissionService
{
    /** @return list<string> */
    public function forMembership(BusinessMembership $membership): array
    {
        if ($membership->status !== 'active') {
            return [];
        }

        $role = Role::where('key', $membership->role)->first();

        $permissions = $role
            ? $role->permissions()->pluck('key')->all()
            : (Permissions::roleDefaults()[$membership->role] ?? []);

        $overrides = $membership->permissionOverrides()->with('permission')->get();

        foreach ($overrides as $override) {
            $key = $override->permission?->key;
            if (! $key) {
                continue;
            }

            if ($override->effect === 'deny') {
                $permissions = array_values(array_diff($permissions, [$key]));
            } elseif (! in_array($key, $permissions, true)) {
                $permissions[] = $key;
            }
        }

        return array_values(array_unique($permissions));
    }
}
