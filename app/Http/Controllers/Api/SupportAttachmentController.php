<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SupportAttachment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SupportAttachmentController extends Controller
{
    public function download(Request $request, string $id): StreamedResponse
    {
        $attachment = SupportAttachment::with(['ticket', 'message'])->findOrFail($id);
        $user = $request->user();
        $ticket = $attachment->ticket;

        if (! $ticket) {
            abort(404);
        }

        $canView = $user->is_support_agent
            || ($ticket->user_id === $user->id && ! $attachment->message?->is_internal);

        if (! $canView) {
            abort(403);
        }

        if (! Storage::disk($attachment->disk)->exists($attachment->path)) {
            abort(404);
        }

        return Storage::disk($attachment->disk)->download(
            $attachment->path,
            $attachment->original_name
        );
    }
}
