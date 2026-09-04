<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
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
        'bvn',
        'nin',
        'preferred_language',
        'fcm_token',
        'avatar_url',
        'is_active',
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
        'phone_verified_at'        => 'datetime',
        'is_active'                => 'boolean',
        'notification_preferences' => 'json',
        'two_factor_confirmed_at'  => 'datetime',
        'two_factor_recovery_codes'=> 'array',
    ];

    public function twoFactorEnabled(): bool
    {
        return !is_null($this->two_factor_secret) && !is_null($this->two_factor_confirmed_at);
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

    public function wallet(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Wallet::class);
    }

    public function virtualAccount(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(VirtualAccount::class)->where('is_active', true)->latestOfMany();
    }

    public function savingsGoals(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(SavingsGoal::class);
    }

    public function transactions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Transaction::class)->latest();
    }

    public function streak(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Streak::class);
    }

    public function autoSaveConfig(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(AutoSaveConfig::class);
    }

    public function bankAccounts(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(BankAccount::class);
    }

    public function notifications(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Notification::class)->orderBy('created_at', 'desc');
    }

    public function unreadNotificationsCount(): int
    {
        return $this->notifications()->where('is_read', false)->count();
    }

    public function businessProfile(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(BusinessProfile::class);
    }

    public function ledgerEntries(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(LedgerEntry::class);
    }

    public function debtors(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Debtor::class);
    }

    // ── Helpers ────────────────────────────────────────────────

    public function isPinSet(): bool
    {
        return !is_null($this->pin_hash);
    }

    public function getIsPinSetAttribute(): bool
    {
        return $this->isPinSet();
    }

    public function hasPassword(): bool
    {
        return !is_null($this->password);
    }

    public function verifyPin(string $pin): bool
    {
        return \Hash::check($pin, $this->pin_hash);
    }

    public function isPhoneVerified(): bool
    {
        return !is_null($this->phone_verified_at);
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
