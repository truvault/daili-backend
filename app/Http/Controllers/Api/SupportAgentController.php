<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SupportTicket;
use App\Models\User;
use App\Services\SupportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SupportAgentController extends Controller
{
    public function __construct(private readonly SupportService $support) {}

    public function index(Request $request): JsonResponse
    {
        $query = SupportTicket::with('user:id,full_name,email,phone')
            ->with('latest_message')
            ->withCount('messages')
            ->orderByDesc('last_reply_at')
            ->orderByDesc('created_at');

        if ($request->filled('status')) {
            $query->where('status', (string) $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = '%'.trim((string) $request->query('search')).'%';
            $query->where(function ($builder) use ($search) {
                $builder->where('reference', 'like', $search)
                    ->orWhere('subject', 'like', $search)
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->where('full_name', 'like', $search)
                            ->orWhere('email', 'like', $search)
                            ->orWhere('phone', 'like', $search);
                    });
            });
        }

        return response()->json(['tickets' => $query->limit(100)->get()]);
    }

    public function show(string $id): JsonResponse
    {
        $ticket = SupportTicket::with([
            'user:id,full_name,email,phone,kyc_status',
            'assignee:id,full_name,email',
            'messages.sender:id,full_name,is_support_agent',
            'messages.attachments',
            'attachments',
        ])->findOrFail($id);

        return response()->json(['ticket' => $ticket]);
    }

    public function reply(Request $request, string $id): JsonResponse
    {
        $maxFiles = (int) config('support.max_attachments', 5);
        $maxKb = (int) config('support.max_attachment_kb', 10240);

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:5000'],
            'internal' => ['nullable', 'boolean'],
            'attachments' => ['nullable', 'array', 'max:'.$maxFiles],
            'attachments.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.$maxKb],
        ]);

        $ticket = SupportTicket::findOrFail($id);

        $message = $this->support->reply(
            $ticket,
            $request->user(),
            (string) $validated['message'],
            $this->uploadedFiles($request),
            (bool) ($validated['internal'] ?? false)
        );

        return response()->json([
            'message' => $message,
            'ticket' => $ticket->fresh(),
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', 'in:open,pending,resolved,closed'],
            'priority' => ['nullable', 'string', 'in:low,normal,high,urgent'],
            'assigned_to' => ['nullable', 'uuid', 'exists:users,id'],
        ]);

        $ticket = SupportTicket::findOrFail($id);
        $status = $validated['status'] ?? null;

        if ($status !== null) {
            $this->support->markStatus($ticket, $status);
        }

        unset($validated['status']);

        if ($validated !== []) {
            if (isset($validated['assigned_to']) && $validated['assigned_to'] !== null) {
                $agent = User::where('is_support_agent', true)->find($validated['assigned_to']);

                if (! $agent) {
                    return response()->json(['message' => 'The selected user is not a support agent.'], 422);
                }
            }

            $ticket->update($validated);
        }

        return response()->json(['ticket' => $ticket->fresh()]);
    }

    private function uploadedFiles(Request $request): array
    {
        $files = $request->file('attachments', []);

        if ($files instanceof \Illuminate\Http\UploadedFile) {
            return [$files];
        }

        return is_array($files) ? $files : [];
    }
}
