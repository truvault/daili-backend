<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Support\Permissions;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request)
    {
        $this->authorizePermission(Permissions::AUDIT_VIEW);

        $context = $this->tenant();

        $query = AuditLog::with('actor')
            ->where('business_id', $context->businessId());

        if ($request->filled('location_id')) {
            $locationId = (string) $request->input('location_id');
            abort_unless(in_array($locationId, $context->locationIds(), true), 403, 'You do not have access to this location.');

            $query->where('location_id', $locationId);
        }

        if ($request->filled('action')) {
            $query->where('action', $request->action);
        }

        $logs = $query->orderByDesc('created_at')->limit(100)->get()->map(fn ($log) => [
            'id' => $log->id,
            'action' => $log->action,
            'subject_type' => $log->subject_type,
            'subject_id' => $log->subject_id,
            'location_id' => $log->location_id,
            'actor' => $log->actor ? [
                'id' => $log->actor->id,
                'full_name' => $log->actor->full_name,
            ] : null,
            'before' => $log->before,
            'after' => $log->after,
            'meta' => $log->meta,
            'ip' => $log->ip,
            'created_at' => $log->created_at?->toDateTimeString(),
        ]);

        return response()->json(['logs' => $logs]);
    }
}
