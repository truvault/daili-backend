<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class SupportTicket extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id',
        'reference',
        'subject',
        'category',
        'priority',
        'status',
        'assigned_to',
        'last_reply_at',
        'closed_at',
        'metadata',
    ];

    protected $casts = [
        'last_reply_at' => 'datetime',
        'closed_at' => 'datetime',
        'metadata' => 'array',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(SupportMessage::class, 'ticket_id')->orderBy('created_at');
    }

    public function latestMessage(): HasOne
    {
        return $this->latest_message();
    }

    public function latest_message(): HasOne
    {
        return $this->hasOne(SupportMessage::class, 'ticket_id')->latestOfMany('created_at');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(SupportAttachment::class, 'ticket_id');
    }

    public static function generateReference(): string
    {
        return 'SUP-'.strtoupper(substr(md5(uniqid('', true)), 0, 8));
    }

    public function isOpen(): bool
    {
        return in_array($this->status, ['open', 'pending'], true);
    }
}
