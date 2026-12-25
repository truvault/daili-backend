<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, HasUuids, Notifiable, SoftDeletes;

    protected $fillable = [
        'full_name',
        'phone',
        'email',
        'password',
        'pin_hash',
        'kyc_status',
        'kyc_provider',
        'kyc_level',
        'kyc_submitted_at',
        'kyc_verified_at',
        'kyc_rejection_reason',
        'anchor_customer_id',
        'bvn',
        'nin',
        'date_of_birth',
        'gender',
        'address_line_1',
        'address_line_2',
        'city',
        'state',
        'postal_code',
        'country',
        'preferred_language',
        'fcm_token',
        'avatar_url',
        'is_active',
        'is_support_agent',
        'phone_verified_at',
        'temp_lock_minutes',
        'notification_preferences',
        'daily_spend_budget_kobo',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'two_factor_confirmed_at',
    ];

    protected $hidden = ['password', 'pin_hash', 'bvn', 'nin', 'remember_token', 'two_factor_secret', 'two_factor_recovery_codes'];

    protected $appends = ['is_pin_set'];

    protected $casts = [
        'phone_verified_at' => 'datetime',
        'kyc_submitted_at' => 'datetime',
        'kyc_verified_at' => 'datetime',
        'date_of_birth' => 'date',
        'is_active' => 'boolean',
        'is_support_agent' => 'boolean',
        'notification_preferences' => 'json',
        'two_factor_confirmed_at' => 'datetime',
        'two_factor_recovery_codes' => 'array',
    ];

    public function twoFactorEnabled(): bool
    {
        return ! is_null($this->two_factor_secret) && ! is_null($this->two_factor_confirmed_at);
    }

    public function getTwoFactorSecretAttribute(?string $value): ?string
    {
        return $value ? decrypt($value) : null;
    }

    public function setTwoFactorSecretAttribute(?string $value): void
    {
        $this->attributes['two_factor_secret'] = $value ? encrypt($value) : null;
    }

    // ── Relationships ──────────────────────────────────────────

    public function wallet(): HasOne
    {
        return $this->hasOne(Wallet::class);
    }

    public function virtualAccount(): HasOne
    {
        return $this->hasOne(VirtualAccount::class)->where('is_active', true)->latestOfMany();
    }

    public function savingsGoals(): HasMany
    {
        return $this->hasMany(SavingsGoal::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class)->latest();
    }

    public function streak(): HasOne
    {
        return $this->hasOne(Streak::class);
    }

    public function autoSaveConfig(): HasOne
    {
        return $this->hasOne(AutoSaveConfig::class);
    }

    public function bankAccounts(): HasMany
    {
        return $this->hasMany(BankAccount::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class)->orderBy('created_at', 'desc');
    }

    public function supportTickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class)->orderByDesc('last_reply_at');
    }

    public function assignedSupportTickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class, 'assigned_to')->orderByDesc('last_reply_at');
    }

    public function unreadNotificationsCount(): int
    {
        return $this->notifications()->where('is_read', false)->count();
    }

    public function businessProfile(): HasOne
    {
        return $this->hasOne(BusinessProfile::class);
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(BusinessMembership::class);
    }

    public function ownedBusinesses(): HasMany
    {
        return $this->hasMany(Business::class, 'owner_user_id');
    }

    public function activeContext(): HasOne
    {
        return $this->hasOne(UserContext::class);
    }

    public function activeBusinesses(): BelongsToMany
    {
        return $this->belongsToMany(Business::class, 'business_memberships')
            ->withPivot(['role', 'status', 'joined_at'])
            ->withTimestamps();
    }

    public function membershipFor(string $businessId): ?BusinessMembership
    {
        return $this->memberships()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->first();
    }

    public function ledgerEntries(): HasMany
    {
        return $this->hasMany(LedgerEntry::class);
    }

    public function debtors(): HasMany
    {
        return $this->hasMany(Debtor::class);
    }

    // ── Helpers ────────────────────────────────────────────────

    public function isPinSet(): bool
    {
        return ! is_null($this->pin_hash);
    }

    public function getIsPinSetAttribute(): bool
    {
        return $this->isPinSet();
    }

    public function hasPassword(): bool
    {
        return ! is_null($this->password);
    }

    public function verifyPin(string $pin): bool
    {
        return \Hash::check($pin, $this->pin_hash);
    }

    public function isPhoneVerified(): bool
    {
        return ! is_null($this->phone_verified_at);
    }

    public function hasCompletedKyc(): bool
    {
        return $this->kyc_status === 'verified';
    }

    public function hasAnchorCustomer(): bool
    {
        return ! empty($this->anchor_customer_id);
    }

    public function kycProfileComplete(): bool
    {
        return ! empty($this->bvn)
            && ! empty($this->date_of_birth)
            && ! empty($this->gender)
            && ! empty($this->address_line_1)
            && ! empty($this->city)
            && ! empty($this->state);
    }

    public function requiresAnchorRekyc(): bool
    {
        return $this->kyc_status === 'verified'
            && (! $this->hasAnchorCustomer() || ! $this->kycProfileComplete());
    }

    public function resetKycForAnchor(): void
    {
        $this->forceFill([
            'kyc_status' => 'none',
            'kyc_verified_at' => null,
        ])->save();
    }

    public function getNotificationPreferencesAttribute(): array
    {
        // Laravel casts to JSON automatically, just return it with defaults merged
        $prefs = $this->attributes['notification_preferences'] ?? null;

        if (is_string($prefs)) {
            $decoded = json_decode($prefs, true);
            if (is_array($decoded)) {
                return array_merge([
                    'push' => true,
                    'email' => true,
                    'savings' => true,
                    'transactions' => true,
                    'goals' => true,
                    'promotions' => false,
                ], $decoded);
            }
        }

        if (is_array($prefs)) {
            return array_merge([
                'push' => true,
                'email' => true,
                'savings' => true,
                'transactions' => true,
                'goals' => true,
                'promotions' => false,
            ], $prefs);
        }

        return [
            'push' => true,
            'email' => true,
            'savings' => true,
            'transactions' => true,
            'goals' => true,
            'promotions' => false,
        ];
    }
}
