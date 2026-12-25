<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryMovement extends Model
{
    use HasUuids;

    protected $fillable = [
        'item_id', 'business_id', 'location_id', 'recorded_by_user_id',
        'type', 'qty_delta', 'unit_cost_kobo', 'unit_price_kobo',
        'balance_after', 'lot_id', 'ledger_entry_id', 'note',
    ];

    protected $casts = [
        'qty_delta' => 'integer',
        'unit_cost_kobo' => 'integer',
        'unit_price_kobo' => 'integer',
        'balance_after' => 'integer',
    ];

    public function item(): BelongsTo
    {
        return $this->belongsTo(InventoryItem::class, 'item_id');
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(InventoryLot::class, 'lot_id');
    }

    public function ledgerEntry(): BelongsTo
    {
        return $this->belongsTo(LedgerEntry::class, 'ledger_entry_id');
    }
}
