<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SupportTicket;
use App\Services\SupportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SupportController extends Controller
{
    public function __construct(private readonly SupportService $support) {}

    public function index(Request $request): JsonResponse
    {
        $tickets = $request->user()
            ->supportTickets()
            ->with('latest_message')
            ->withCount('messages')
            ->limit(50)
            ->get();

        return response()->json(['tickets' => $tickets]);
    }

    public function store(Request $request): JsonResponse
    {
        $maxFiles = (int) config('support.max_attachments', 5);
        $maxKb = (int) config('support.max_attachment_kb', 10240);

        $validated = $request->validate([
            'subject' => ['required', 'string', 'min:3', 'max:160'],
            'category' => ['nullable', 'string', 'in:general,account,transfer,kyc,savings,business,other'],
            'priority' => ['nullable', 'string', 'in:low,normal,high,urgent'],
            'message' => ['required', 'string', 'min:5', 'max:5000'],
            'attachments' => ['nullable', 'array', 'max:'.$maxFiles],
            'attachments.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.$maxKb],
        ]);

        $ticket = $this->support->createTicket(
            $request->user(),
            $validated,
            $this->uploadedFiles($request)
        );

        return response()->json(['ticket' => $this->userTicket($ticket)], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $ticket = $request->user()
            ->supportTickets()
            ->with([
                'messages' => fn ($query) => $query->where('is_internal', false)->with([
                    'attachments',
                    'sender:id,full_name',
                ]),
            ])
            ->findOrFail($id);

        return response()->json(['ticket' => $ticket]);
    }

    public function reply(Request $request, string $id): JsonResponse
    {
        $maxFiles = (int) config('support.max_attachments', 5);
        $maxKb = (int) config('support.max_attachment_kb', 10240);

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:5000'],
            'attachments' => ['nullable', 'array', 'max:'.$maxFiles],
            'attachments.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.$maxKb],
        ]);

        $ticket = SupportTicket::where('user_id', $request->user()->id)->findOrFail($id);

        $message = $this->support->reply(
            $ticket,
            $request->user(),
            (string) $validated['message'],
            $this->uploadedFiles($request)
        );

        return response()->json([
            'message' => $message,
            'ticket' => $this->userTicket($ticket->fresh()),
        ], 201);
    }

    public function close(Request $request, string $id): JsonResponse
    {
        $ticket = SupportTicket::where('user_id', $request->user()->id)->findOrFail($id);
        $this->support->markStatus($ticket, 'closed');

        return response()->json(['ticket' => $ticket->fresh()]);
    }

    private function userTicket(SupportTicket $ticket): SupportTicket
    {
        return $ticket->load([
            'messages' => fn ($query) => $query->where('is_internal', false)->with([
                'attachments',
                'sender:id,full_name',
            ]),
        ]);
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
