<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class InventoryLot extends Model
{
    use HasUuids;

    protected $fillable = [
        'item_id', 'business_id', 'location_id', 'recorded_by_user_id',
        'qty_remaining', 'unit_cost_kobo', 'purchased_at', 'note',
    ];

    protected $casts = [
        'qty_remaining' => 'integer',
        'unit_cost_kobo' => 'integer',
        'purchased_at' => 'datetime',
    ];

    public function getUnitCostAttribute(): float
    {
        return $this->unit_cost_kobo / 100;
    }

    /**
     * Original purchased quantity in this lot = remaining + what's been consumed
     * (sale/stock_out movements linked to the lot).
     */
    public function originalQuantity(): int
    {
        $consumed = (int) $this->movements()
            ->whereIn('type', ['sale', 'stock_out'])
            ->sum(DB::raw('ABS(qty_delta)'));

        return (int) $this->qty_remaining + $consumed;
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(InventoryItem::class, 'item_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class, 'lot_id');
    }
}
