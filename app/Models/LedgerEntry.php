<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class LedgerEntry extends Model
{
    use HasUuids;

    const TYPES = ['sale', 'expense', 'stock'];
    const ENTRY_TYPES = ['sale', 'expense', 'stock', 'withdrawal'];

    protected $fillable = [
        'user_id', 'type', 'label', 'amount_kobo', 'cost_kobo', 'entry_type',
        'quantity', 'unit_price_kobo', 'stock_ref', 'lot_id', 'category', 'entry_date', 'note',
    ];

    protected $casts = [
        'amount_kobo'     => 'integer',
        'cost_kobo'       => 'integer',
        'entry_type'      => 'string',
        'quantity'        => 'integer',
        'unit_price_kobo' => 'integer',
        'entry_date'      => 'datetime',
    ];

    public function getAmountAttribute(): float
    {
        return $this->amount_kobo / 100;
    }

    /**
     * Margin made on this entry (sale amount minus cost of goods), in kobo.
     */
    public function getMarginKobo(): int
    {
        return (int) $this->amount_kobo - (int) ($this->cost_kobo ?? 0);
    }

    public function user(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function lot(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(InventoryLot::class, 'lot_id');
    }
}
