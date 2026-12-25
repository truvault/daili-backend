<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class InventoryItem extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'business_id', 'location_id', 'recorded_by_user_id',
        'name', 'sku', 'unit', 'cost_price_kobo', 'sale_price_kobo',
        'quantity', 'low_stock_threshold', 'stock_ref',
    ];

    public function scopeForBusiness($query, string $businessId)
    {
        return $query->where('business_id', $businessId);
    }

    public function scopeForLocation($query, string $locationId)
    {
        return $query->where('location_id', $locationId);
    }

    protected $casts = [
        'cost_price_kobo' => 'integer',
        'sale_price_kobo' => 'integer',
        'quantity' => 'integer',
        'low_stock_threshold' => 'integer',
    ];

    public function getCostPriceAttribute(): float
    {
        return $this->cost_price_kobo / 100;
    }

    public function getSalePriceAttribute(): ?float
    {
        return $this->sale_price_kobo !== null ? $this->sale_price_kobo / 100 : null;
    }

    public function getStockValueKoboAttribute(): int
    {
        // Accurate valuation: sum over FIFO lots (remaining qty × frozen unit cost).
        // Falls back to the legacy flat cost only when no lots exist (legacy data).
        $lotValue = (int) $this->lots()->sum(DB::raw('qty_remaining * unit_cost_kobo'));
        if ($lotValue > 0 || $this->lots()->exists()) {
            return $lotValue;
        }

        return (int) $this->cost_price_kobo * $this->quantity;
    }

    public function isLowStock(): bool
    {
        return $this->quantity <= $this->low_stock_threshold;
    }

    public function lots(): HasMany
    {
        return $this->hasMany(InventoryLot::class, 'item_id');
    }

    public function activeLots(): HasMany
    {
        return $this->hasMany(InventoryLot::class, 'item_id')->where('qty_remaining', '>', 0)->orderBy('purchased_at');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class, 'item_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(BusinessLocation::class, 'location_id');
    }
}
