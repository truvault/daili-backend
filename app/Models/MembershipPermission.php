<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MembershipPermission extends Model
{
    use HasUuids;

    protected $fillable = ['membership_id', 'permission_id', 'effect'];

    public function membership(): BelongsTo
    {
        return $this->belongsTo(BusinessMembership::class);
    }

    public function permission(): BelongsTo
    {
        return $this->belongsTo(Permission::class);
    }
}
