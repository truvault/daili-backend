<?php

namespace App\Services;

use App\Models\Notification;
use App\Models\SupportAttachment;
use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class SupportService
{
    public function createTicket(User $user, array $data, array $files = []): SupportTicket
    {
        $ticket = DB::transaction(function () use ($user, $data, $files) {
            $ticket = SupportTicket::create([
                'user_id' => $user->id,
                'reference' => SupportTicket::generateReference(),
                'subject' => (string) $data['subject'],
                'category' => (string) ($data['category'] ?? 'general'),
                'priority' => (string) ($data['priority'] ?? 'normal'),
                'status' => 'open',
                'last_reply_at' => now(),
            ]);

            $message = $this->addMessage($ticket, $user, (string) $data['message'], 'user', false);
            $this->storeAttachments($ticket, $message, $user, $files);

            return $ticket;
        });

        $this->notifyAgents($ticket, 'New support ticket', 'A new support ticket needs attention.');

        return $ticket->load(['messages.attachments', 'attachments']);
    }

    public function reply(SupportTicket $ticket, User $sender, string $body, array $files = [], bool $internal = false): SupportMessage
    {
        $isAgent = $sender->is_support_agent;

        $message = DB::transaction(function () use ($ticket, $sender, $body, $files, $internal, $isAgent) {
            $message = $this->addMessage(
                $ticket,
                $sender,
                $body,
                $isAgent ? 'agent' : 'user',
                $internal
            );

            $this->storeAttachments($ticket, $message, $sender, $files);

            $ticket->update([
                'status' => $isAgent ? 'pending' : 'open',
                'last_reply_at' => now(),
                'closed_at' => null,
            ]);

            return $message;
        });

        if (! $internal) {
            if ($isAgent) {
                $this->notifyUser($ticket, 'Support replied to your ticket', 'DAILI Support has replied to '.$ticket->reference.'.');
            } else {
                $this->notifyAgents($ticket, 'Customer replied to a ticket', 'The customer replied to '.$ticket->reference.'.');
            }
        }

        return $message->load('attachments');
    }

    public function markStatus(SupportTicket $ticket, string $status): SupportTicket
    {
        $ticket->update([
            'status' => $status,
            'closed_at' => $status === 'closed' ? now() : null,
        ]);

        if ($status === 'closed') {
            $this->notifyUser($ticket, 'Support ticket closed', 'Your support ticket '.$ticket->reference.' has been closed.');
        }

        return $ticket;
    }

    public function notifyAgents(SupportTicket $ticket, string $title, string $message): void
    {
        $agents = User::where('is_support_agent', true)->where('is_active', true)->get();

        foreach ($agents as $agent) {
            Notification::createForUser($agent, 'support', $title, $message, [
                'ticket_id' => $ticket->id,
                'reference' => $ticket->reference,
            ]);
        }

        $recipients = $agents->pluck('email')->filter()->unique()->values()->all();
        $fallback = (string) config('support.notification_email', config('support.email'));

        if ($recipients === [] && $fallback !== '') {
            $recipients = [$fallback];
        }

        $this->sendMail($recipients, '[DAILI Support] '.$ticket->reference.' — '.$ticket->subject, $message);
    }

    public function notifyUser(SupportTicket $ticket, string $title, string $message): void
    {
        $user = $ticket->user;

        if (! $user) {
            return;
        }

        Notification::createForUser($user, 'support', $title, $message, [
            'ticket_id' => $ticket->id,
            'reference' => $ticket->reference,
        ]);

        if ($user->email) {
            $this->sendMail(
                [$user->email],
                '[DAILI Support] '.$ticket->reference.' — '.$ticket->subject,
                $message
            );
        }
    }

    private function addMessage(SupportTicket $ticket, User $sender, string $body, string $senderType, bool $internal): SupportMessage
    {
        return SupportMessage::create([
            'ticket_id' => $ticket->id,
            'sender_id' => $sender->id,
            'sender_type' => $senderType,
            'body' => $body,
            'is_internal' => $internal,
        ]);
    }

    private function storeAttachments(SupportTicket $ticket, SupportMessage $message, User $uploader, array $files): void
    {
        foreach ($files as $file) {
            if (! $file instanceof UploadedFile) {
                continue;
            }

            $path = $file->store('support/'.$ticket->id, 'local');

            SupportAttachment::create([
                'ticket_id' => $ticket->id,
                'message_id' => $message->id,
                'uploaded_by' => $uploader->id,
                'disk' => 'local',
                'path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size' => $file->getSize() ?: 0,
            ]);
        }
    }

    private function sendMail(array $recipients, string $subject, string $body): void
    {
        $recipients = array_values(array_filter(array_unique($recipients)));

        if ($recipients === []) {
            return;
        }

        try {
            Mail::raw($body, function ($mail) use ($recipients, $subject) {
                $mail->to($recipients)->subject($subject);

                $supportEmail = (string) config('support.email');

                if ($supportEmail !== '') {
                    $mail->replyTo($supportEmail, 'DAILI Support');
                }
            });
        } catch (\Throwable $e) {
            Log::warning('Support email could not be sent', [
                'recipients' => $recipients,
                'subject' => $subject,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
