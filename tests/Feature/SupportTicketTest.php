<?php

namespace Tests\Feature;

use App\Models\SupportTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SupportTicketTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_user_can_create_list_and_reply_to_a_ticket(): void
    {
        Storage::fake('local');
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $create = $this->postJson('/api/v1/support/tickets', [
            'subject' => 'Transfer not received',
            'category' => 'transfer',
            'priority' => 'high',
            'message' => 'My transfer has been pending for an hour.',
            'attachments' => [UploadedFile::fake()->image('receipt.png')],
        ]);

        $create->assertCreated()
            ->assertJsonPath('ticket.subject', 'Transfer not received')
            ->assertJsonPath('ticket.messages.0.body', 'My transfer has been pending for an hour.');

        $ticket = SupportTicket::firstOrFail();
        $this->assertSame($user->id, $ticket->user_id);
        $this->assertSame(1, $ticket->messages()->count());
        $this->assertSame(1, $ticket->attachments()->count());
        Storage::disk('local')->assertExists($ticket->attachments()->first()->path);

        $this->getJson('/api/v1/support/tickets')
            ->assertOk()
            ->assertJsonCount(1, 'tickets')
            ->assertJsonPath('tickets.0.latest_message.body', 'My transfer has been pending for an hour.');

        $this->postJson("/api/v1/support/tickets/{$ticket->id}/reply", [
            'message' => 'Adding the transaction reference.',
        ])->assertCreated()
            ->assertJsonPath('ticket.status', 'open');

        $this->assertSame(2, $ticket->messages()->count());
    }

    public function test_agent_endpoints_require_a_support_agent(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/support/agent/tickets')->assertForbidden();

        $agent = User::factory()->create(['is_support_agent' => true]);
        Sanctum::actingAs($agent);

        $ticket = SupportTicket::create([
            'user_id' => $user->id,
            'reference' => SupportTicket::generateReference(),
            'subject' => 'Account issue',
            'category' => 'account',
            'priority' => 'normal',
            'status' => 'open',
            'last_reply_at' => now(),
        ]);

        $this->getJson('/api/v1/support/agent/tickets')
            ->assertOk()
            ->assertJsonCount(1, 'tickets');

        $this->postJson("/api/v1/support/agent/tickets/{$ticket->id}/reply", [
            'message' => 'We are checking this now.',
            'internal' => false,
        ])->assertCreated();

        $this->assertSame('pending', $ticket->fresh()->status);
        $this->assertSame(1, $ticket->messages()->where('sender_type', 'agent')->count());
    }

    public function test_users_cannot_read_another_users_ticket(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $ticket = SupportTicket::create([
            'user_id' => $owner->id,
            'reference' => SupportTicket::generateReference(),
            'subject' => 'Private issue',
            'category' => 'general',
            'priority' => 'normal',
            'status' => 'open',
        ]);

        Sanctum::actingAs($other);

        $this->getJson("/api/v1/support/tickets/{$ticket->id}")->assertNotFound();
        $this->postJson("/api/v1/support/tickets/{$ticket->id}/reply", ['message' => 'Hello'])->assertNotFound();
    }
}
