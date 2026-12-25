<?php

namespace App\Services\Tenancy;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;

class AuditLogger
{
    public function log(
        string $action,
        ?Model $subject = null,
        ?array $before = null,
        ?array $after = null,
        array $meta = [],
    ): AuditLog {
        $context = app(TenantContext::class);

        return AuditLog::create([
            'business_id' => $context->businessId(),
            'location_id' => $context->locationId(),
            'actor_user_id' => $context->user()?->id ?? auth()->id(),
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject?->getKey(),
            'before' => $before,
            'after' => $after,
            'meta' => $meta ?: null,
            'ip' => request()?->ip(),
            'user_agent' => substr((string) request()?->userAgent(), 0, 255) ?: null,
        ]);
    }
}
