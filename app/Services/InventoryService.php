<?php

namespace App\Services;

use App\Models\InventoryItem;
use App\Models\InventoryLot;
use App\Models\InventoryMovement;
use App\Models\LedgerEntry;
use App\Models\User;
use App\Support\BusinessScope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class InventoryService
{
    public function __construct(
        private readonly NotifierService $notifier,
    ) {}

    /**
     * List inventory items with stock value and low-stock flags.
     *
     * @return array{items: Collection, total_value_kobo: int, low_stock_count: int}
     */
    public function list(BusinessScope $scope): array
    {
        $items = $this->itemQuery($scope)
            ->withCount('activeLots as lot_count')
            ->orderBy('name')
            ->get()
            ->map(fn (InventoryItem $i) => $this->shape($i));

        $totalValueKobo = (int) $items->sum('stock_value_kobo');
        $lowStockCount = $items->filter(fn ($i) => $i['is_low_stock'])->count();

        return [
            'items' => $items,
            'total_value_kobo' => $totalValueKobo,
            'low_stock_count' => $lowStockCount,
        ];
    }

    public function present(InventoryItem $item): array
    {
        $item->loadCount('activeLots as lot_count');

        return $this->shape($item);
    }

    public function create(User $user, BusinessScope $scope, array $data): InventoryItem
    {
        $locationId = $this->requireLocation($scope);
        $unitCostKobo = isset($data['cost_price']) ? (int) round((float) $data['cost_price'] * 100) : 0;
        $quantity = (int) ($data['quantity'] ?? 0);

        $item = InventoryItem::create([
            'user_id' => $user->id,
            'business_id' => $scope->businessId,
            'location_id' => $locationId,
            'recorded_by_user_id' => $user->id,
            'name' => $data['name'],
            'unit' => $data['unit'] ?? null,
            'cost_price_kobo' => $unitCostKobo,
            'sale_price_kobo' => isset($data['sale_price']) ? (int) round((float) $data['sale_price'] * 100) : null,
            'quantity' => $quantity,
            'low_stock_threshold' => (int) ($data['low_stock_threshold'] ?? 5),
        ]);

        $item->stock_ref = Str::slug($item->name).'-'.substr($item->id, 0, 8);
        $item->sku = $data['sku'] ?? ('SKU-'.strtoupper(substr(Str::slug($item->name), 0, 4)).'-'.substr($item->id, 0, 8));
        $item->save();

        // Opening stock becomes a lot so its cost is frozen and COGS is accurate.
        if ($quantity > 0 && $unitCostKobo > 0) {
            $lot = InventoryLot::create([
                'item_id' => $item->id,
                'business_id' => $scope->businessId,
                'location_id' => $locationId,
                'recorded_by_user_id' => $user->id,
                'qty_remaining' => $quantity,
                'unit_cost_kobo' => $unitCostKobo,
                'purchased_at' => now(),
                'note' => 'Opening stock',
            ]);

            $entry = $this->bookPurchase($user, $scope, $item, $quantity, $unitCostKobo, 'Opening stock');

            InventoryMovement::create([
                'item_id' => $item->id,
                'business_id' => $scope->businessId,
                'location_id' => $locationId,
                'recorded_by_user_id' => $user->id,
                'type' => 'opening',
                'qty_delta' => $quantity,
                'unit_cost_kobo' => $unitCostKobo,
                'balance_after' => $quantity,
                'lot_id' => $lot->id,
                'ledger_entry_id' => $entry->id,
                'note' => 'Opening stock',
            ]);
        }

        return $item;
    }

    public function update(User $user, BusinessScope $scope, string $id, array $data): InventoryItem
    {
        $item = $this->itemQuery($scope)->findOrFail($id);

        if (array_key_exists('name', $data)) {
            $item->name = $data['name'];
        }
        if (array_key_exists('sku', $data)) {
            $item->sku = $data['sku'];
        }
        if (array_key_exists('unit', $data)) {
            $item->unit = $data['unit'];
        }
        if (array_key_exists('cost_price', $data)) {
            $item->cost_price_kobo = (int) round((float) $data['cost_price'] * 100);
        }
        if (array_key_exists('sale_price', $data)) {
            $item->sale_price_kobo = $data['sale_price'] !== '' && $data['sale_price'] !== null ? (int) round((float) $data['sale_price'] * 100) : null;
        }
        if (array_key_exists('low_stock_threshold', $data)) {
            $item->low_stock_threshold = (int) $data['low_stock_threshold'];
        }

        $item->save();

        // Only sync quantity when explicit; otherwise lots govern quantity.
        if (array_key_exists('quantity', $data)) {
            $item = $this->syncQuantity($user, $scope, $item, (int) $data['quantity']);
        }

        return $item;
    }

    public function destroy(BusinessScope $scope, string $id): void
    {
        $this->itemQuery($scope)->findOrFail($id)->delete();
    }

    /**
     * Purchase/restock an item: buys new units, adds a new FIFO lot at the
     * purchase cost, books the purchase into the ledger (stock entry), and
     * records the movements. The item's reference cost_price is left untouched
     * so historical lots keep their own frozen costs.
     */
    public function restock(User $user, BusinessScope $scope, string $id, int $qty, ?float $costPrice = null): InventoryItem
    {
        if ($qty <= 0) {
            throw new \DomainException('Quantity must be greater than zero.', 422);
        }

        return DB::transaction(function () use ($user, $scope, $id, $qty, $costPrice) {
            $item = $this->itemQuery($scope)->lockForUpdate()->findOrFail($id);

            $unitCost = $costPrice !== null ? $costPrice : ($item->cost_price_kobo ?? 0) / 100;
            $unitCostKobo = (int) round($unitCost * 100);

            $lot = InventoryLot::create([
                'item_id' => $item->id,
                'business_id' => $scope->businessId,
                'location_id' => $item->location_id,
                'recorded_by_user_id' => $user->id,
                'qty_remaining' => $qty,
                'unit_cost_kobo' => $unitCostKobo,
                'purchased_at' => now(),
                'note' => 'Restock purchase',
            ]);

            $item->quantity += $qty;
            $item->save();

            $entry = $this->bookPurchase($user, $scope, $item, $qty, $unitCostKobo, 'Restocked');

            InventoryMovement::create([
                'item_id' => $item->id,
                'business_id' => $scope->businessId,
                'location_id' => $item->location_id,
                'recorded_by_user_id' => $user->id,
                'type' => 'restock',
                'qty_delta' => $qty,
                'unit_cost_kobo' => $unitCostKobo,
                'balance_after' => $item->quantity,
                'lot_id' => $lot->id,
                'ledger_entry_id' => $entry->id,
                'note' => 'Restock purchase',
            ]);

            return $item;
        });
    }

    /**
     * Record a sale of inventory. Decrements quantity by consuming lots FIFO
     * (oldest purchase first) and freezes the COGS on the sale entry using the
     * actual lot costs. Historical reports therefore never change when prices
     * change later.
     */
    public function sell(User $user, BusinessScope $scope, string $id, int $qty, ?float $unitPrice = null, ?string $note = null): LedgerEntry
    {
        if ($qty <= 0) {
            throw new \DomainException('Quantity must be greater than zero.', 422);
        }

        return DB::transaction(function () use ($user, $scope, $id, $qty, $unitPrice, $note) {
            $item = $this->itemQuery($scope)->lockForUpdate()->findOrFail($id);

            if ($item->quantity < $qty) {
                throw new \DomainException("Insufficient stock for '{$item->name}'. Available: {$item->quantity}.", 422);
            }

            $price = $unitPrice !== null ? $unitPrice : ($item->sale_price_kobo !== null ? $item->sale_price_kobo / 100 : null);
            if ($price === null) {
                throw new \DomainException("No sale price set for '{$item->name}'. Enter a unit price.", 422);
            }
            $priceKobo = (int) round($price * 100);

            // Consume lots FIFO (oldest purchased first).
            $lots = InventoryLot::where('item_id', $item->id)
                ->where('qty_remaining', '>', 0)
                ->orderBy('purchased_at')
                ->orderBy('created_at')
                ->lockForUpdate()
                ->get();

            $remaining = $qty;
            $cogsKobo = 0;
            $lotConsumption = [];

            foreach ($lots as $lot) {
                if ($remaining <= 0) {
                    break;
                }
                $take = min($lot->qty_remaining, $remaining);
                $cogsKobo += $take * $lot->unit_cost_kobo;
                $lotConsumption[] = [
                    'lot' => $lot,
                    'qty' => $take,
                ];
                $remaining -= $take;
            }

            if ($remaining > 0) {
                throw new \DomainException("Insufficient stock on lots for '{$item->name}'.", 422);
            }

            $item->quantity -= $qty;
            $item->save();

            $entry = LedgerEntry::create([
                'user_id' => $user->id,
                'business_id' => $scope->businessId,
                'location_id' => $item->location_id,
                'recorded_by_user_id' => $user->id,
                'type' => 'sale',
                'entry_type' => 'sale',
                'label' => $item->name,
                'amount_kobo' => $qty * $priceKobo,
                'cost_kobo' => (int) $cogsKobo,
                'quantity' => $qty,
                'unit_price_kobo' => $priceKobo,
                'stock_ref' => $item->stock_ref,
                'category' => 'sale',
                'entry_date' => now(),
                'note' => $note ?? 'Inventory sale',
            ]);

            foreach ($lotConsumption as $c) {
                $lot = $c['lot'];
                $lot->qty_remaining -= $c['qty'];
                $lot->save();

                InventoryMovement::create([
                    'item_id' => $item->id,
                    'business_id' => $scope->businessId,
                    'location_id' => $item->location_id,
                    'recorded_by_user_id' => $user->id,
                    'type' => 'sale',
                    'qty_delta' => -$c['qty'],
                    'unit_cost_kobo' => $lot->unit_cost_kobo,
                    'unit_price_kobo' => $priceKobo,
                    'balance_after' => $item->quantity,
                    'lot_id' => $lot->id,
                    'ledger_entry_id' => $entry->id,
                    'note' => 'Inventory sale',
                ]);
            }

            $this->notifyLowStock($user, $item);

            return $entry;
        });
    }

    /**
     * Adjust stock level (write-ons/write-offs). Records an adjustment/stock_out
     * movement and updates lots.
     */
    public function adjust(User $user, BusinessScope $scope, string $id, int $newQuantity, ?string $note = null): InventoryItem
    {
        if ($newQuantity < 0) {
            throw new \DomainException('Quantity cannot be negative.', 422);
        }

        return DB::transaction(function () use ($user, $scope, $id, $newQuantity, $note) {
            $item = $this->itemQuery($scope)->lockForUpdate()->findOrFail($id);

            $delta = $newQuantity - $item->quantity;

            if ($delta > 0) {
                // Add to the most recent lot at default cost (a found-in-stock add).
                $unitCostKobo = (int) ($item->cost_price_kobo ?? 0);
                $lot = InventoryLot::where('item_id', $item->id)
                    ->where('qty_remaining', '>', 0)
                    ->orderByDesc('purchased_at')
                    ->orderByDesc('created_at')
                    ->first();
                if ($lot) {
                    $lot->qty_remaining += $delta;
                    $lot->save();
                } else {
                    $lot = InventoryLot::create([
                        'item_id' => $item->id,
                        'business_id' => $scope->businessId,
                        'location_id' => $item->location_id,
                        'recorded_by_user_id' => $user->id,
                        'qty_remaining' => $delta,
                        'unit_cost_kobo' => $unitCostKobo,
                        'purchased_at' => now(),
                        'note' => $note ?? 'Adjustment',
                    ]);
                }
                $type = 'adjustment';
            } elseif ($delta < 0) {
                // Consume lots FIFO for the write-off.
                $lots = InventoryLot::where('item_id', $item->id)
                    ->where('qty_remaining', '>', 0)
                    ->orderBy('purchased_at')
                    ->lockForUpdate()
                    ->get();
                $remaining = -$delta;
                foreach ($lots as $lot) {
                    if ($remaining <= 0) {
                        break;
                    }
                    $take = min($lot->qty_remaining, $remaining);
                    $lot->qty_remaining -= $take;
                    $lot->save();
                    $remaining -= $take;
                }
                $type = 'stock_out';
            } else {
                return $item;
            }

            $item->quantity = $newQuantity;
            $item->save();

            InventoryMovement::create([
                'item_id' => $item->id,
                'business_id' => $scope->businessId,
                'location_id' => $item->location_id,
                'recorded_by_user_id' => $user->id,
                'type' => $type,
                'qty_delta' => $delta,
                'balance_after' => $item->quantity,
                'note' => $note ?? ($type === 'stock_out' ? 'Stock write-off' : 'Stock adjustment'),
            ]);

            $this->notifyLowStock($user, $item);

            return $item;
        });
    }

    /**
     * FIFO lots (cost history) + movements for reporting.
     */
    public function lots(BusinessScope $scope, string $id): array
    {
        $item = $this->itemQuery($scope)->findOrFail($id);

        $lots = InventoryLot::where('item_id', $item->id)
            ->orderByDesc('purchased_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (InventoryLot $l) => [
                'id' => $l->id,
                'qty_remaining' => $l->qty_remaining,
                'qty_original' => $l->originalQuantity(),
                'unit_cost_kobo' => $l->unit_cost_kobo,
                'unit_cost' => $l->unit_cost,
                'purchased_at' => $l->purchased_at?->toIso8601String(),
                'note' => $l->note,
                'value_kobo' => (int) $l->qty_remaining * $l->unit_cost_kobo,
            ]);

        $movements = InventoryMovement::where('item_id', $item->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn (InventoryMovement $m) => [
                'id' => $m->id,
                'type' => $m->type,
                'qty_delta' => $m->qty_delta,
                'balance_after' => $m->balance_after,
                'unit_cost_kobo' => $m->unit_cost_kobo,
                'unit_price_kobo' => $m->unit_price_kobo,
                'lot_id' => $m->lot_id,
                'note' => $m->note,
                'created_at' => $m->created_at?->toIso8601String(),
            ]);

        return [
            'item' => $this->shape($item),
            'lots' => $lots,
            'movements' => $movements,
        ];
    }

    private function bookPurchase(User $user, BusinessScope $scope, InventoryItem $item, int $qty, int $unitCostKobo, string $label): LedgerEntry
    {
        return LedgerEntry::create([
            'user_id' => $user->id,
            'business_id' => $scope->businessId,
            'location_id' => $item->location_id,
            'recorded_by_user_id' => $user->id,
            'type' => 'stock',
            'entry_type' => 'stock',
            'label' => $item->name,
            'amount_kobo' => (int) ($qty * $unitCostKobo),
            'cost_kobo' => (int) ($qty * $unitCostKobo),
            'quantity' => $qty,
            'unit_price_kobo' => $unitCostKobo,
            'stock_ref' => $item->stock_ref,
            'category' => 'stock',
            'entry_date' => now(),
            'note' => $label,
        ]);
    }

    /**
     * Sync the stored quantity column to the requested target (used when the
     * frontend sets quantity directly via edit).
     */
    private function syncQuantity(User $user, BusinessScope $scope, InventoryItem $item, int $target): InventoryItem
    {
        return $this->adjust($user, $scope, $item->id, $target, 'Quantity set in edit');
    }

    private function notifyLowStock(User $user, InventoryItem $item): void
    {
        if ($item->isLowStock() && $item->quantity > 0) {
            $this->notifier->notifyOnce(
                $user,
                'low_stock',
                "Low stock: {$item->name}",
                "Only {$item->quantity} unit(s) of '{$item->name}' left. Restock soon so you don't miss sales.",
                ['inventory_item_id' => $item->id, 'quantity' => $item->quantity]
            );
        } elseif ($item->quantity === 0) {
            $this->notifier->notifyOnce(
                $user,
                'out_of_stock',
                "Out of stock: {$item->name}",
                "'{$item->name}' is now out of stock. Restock to keep selling.",
                ['inventory_item_id' => $item->id]
            );
        }
    }

    private function itemQuery(BusinessScope $scope): Builder
    {
        return $scope->applyTo(InventoryItem::query());
    }

    private function requireLocation(BusinessScope $scope): string
    {
        if (! $scope->locationId || $scope->appliesToAllLocations()) {
            throw new \DomainException('Select a location before managing inventory.', 422);
        }

        return $scope->locationId;
    }

    private function shape(InventoryItem $i): array
    {
        return [
            'id' => $i->id,
            'business_id' => $i->business_id,
            'location_id' => $i->location_id,
            'name' => $i->name,
            'sku' => $i->sku,
            'unit' => $i->unit,
            'cost_price' => $i->cost_price,
            'cost_price_kobo' => $i->cost_price_kobo,
            'sale_price' => $i->sale_price,
            'sale_price_kobo' => $i->sale_price_kobo,
            'quantity' => $i->quantity,
            'low_stock_threshold' => $i->low_stock_threshold,
            'stock_ref' => $i->stock_ref,
            'stock_value_kobo' => $i->stock_value_kobo,
            'lot_count' => $i->lot_count ?? $i->activeLots()->count(),
            'is_low_stock' => $i->isLowStock(),
        ];
    }
}
