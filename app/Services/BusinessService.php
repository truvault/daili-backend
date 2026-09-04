<?php

namespace App\Services;

use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\LedgerEntry;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class BusinessService
{
    /**
     * Get today's ledger summary (sales, expenses, COGS, gross, net, counts).
     *
     * COGS uses the FROZEN cost captured on each 'sale' entry at the time of
     * the sale (never the item's current cost), so historical reports stay
     * stable when prices change.
     */
    public function dailySummary(string $userId, \DateTimeInterface|string|null $date = null): array
    {
        $day = $date ? Carbon::parse($date) : now();
        $rows = DB::table('ledger_entries')
            ->where('user_id', $userId)
            ->whereDate('entry_date', $day->toDateString())
            ->selectRaw("type, entry_type, COUNT(*) as count, COALESCE(SUM(amount_kobo),0) as total, COALESCE(SUM(cost_kobo),0) as cost, COALESCE(SUM(quantity),0) as units")
            ->groupBy('type', 'entry_type')
            ->get();

        $sales = 0; $expense = 0; $stock = 0; $cogs = 0; $withdrawals = 0;
        $salesCount = 0; $unitsSold = 0; $count = 0;

        foreach ($rows as $r) {
            $count += (int) $r->count;
            if ($r->entry_type === 'withdrawal') {
                $withdrawals += (int) $r->total;
                continue;
            }
            if ($r->type === 'sale') {
                $sales      += (int) $r->total;
                $salesCount += (int) $r->count;
                $unitsSold  += (int) $r->units;
                $cogs       += (int) $r->cost; // frozen COGS on sale entries
            }
            if ($r->type === 'expense')  $expense += (int) $r->total;
            if ($r->type === 'stock')    $stock   += (int) $r->total; // purchases, not COGS
        }

        $gross = $sales - $cogs;

        return [
            'date'             => $day->toDateString(),
            'sales_kobo'       => $sales,
            'expense_kobo'     => $expense,
            'stock_kobo'       => $stock,
            'cogs_kobo'        => $cogs,
            'gross_profit_kobo'=> $gross,
            'gross_margin'     => $sales > 0 ? (int) round(($gross / $sales) * 100) : 0,
            'withdrawals_kobo' => $withdrawals,
            'revenue_kobo'     => $sales,
            'net_kobo'         => $gross - $expense - $withdrawals,
            'sales_count'      => $salesCount,
            'units_sold'       => $unitsSold,
            'entries'          => $count,
        ];
    }

    /**
     * Cash flow aggregations broken into buckets of N-days for the last X days.
     */
    public function cashFlow(string $userId, int $days = 42, int $bucketDays = 7): array
    {
        $start = now()->subDays($days - 1)->startOfDay();
        $rows = DB::table('ledger_entries')
            ->where('user_id', $userId)
            ->where('entry_date', '>=', $start)
            ->selectRaw("DATE(entry_date) as d, type, entry_type, SUM(amount_kobo) as total")
            ->groupBy('d', 'type', 'entry_type')
            ->get();

        $buckets = [];
        $cursor = $start->copy();
        $today = now()->startOfDay();

        while ($cursor->lte($today)) {
            $bucketEnd = $cursor->copy()->addDays($bucketDays)->subSecond();
            $buckets[] = [
                'from' => $cursor->toDateString(),
                'to'   => $bucketEnd->toDateString(),
                'label' => 'Wk' . count($buckets),
                'sales' => 0,
                'expense' => 0,
                'withdrawals' => 0,
                'net' => 0,
            ];
            $cursor = $cursor->copy()->addDays($bucketDays);
        }

        foreach ($rows as $row) {
            $date = Carbon::parse($row->d);
            foreach ($buckets as &$bucket) {
                if ($date->gte(Carbon::parse($bucket['from'])->startOfDay())
                    && $date->lte(Carbon::parse($bucket['to'])->endOfDay())) {
                    if ($row->entry_type === 'withdrawal') $bucket['withdrawals'] += (int) $row->total;
                    elseif ($row->type === 'sale')         $bucket['sales']      += (int) $row->total;
                    elseif ($row->type === 'expense')      $bucket['expense']    += (int) $row->total;
                    break;
                }
            }
            unset($bucket);
        }

        foreach ($buckets as &$b) {
            $b['net'] = $b['sales'] - $b['expense'] - $b['withdrawals'];
        }

        return $buckets;
    }

    /**
     * Total distinct days logged (any entry).
     */
    public function daysLogged(string $userId): int
    {
        return DB::table('ledger_entries')
            ->where('user_id', $userId)
            ->distinct()
            ->count(DB::raw('DATE(entry_date)'));
    }

    /**
     * Credit-readiness score 0-100 based on the spec: (Days Logged / 60) × 100.
     */
    public function creditReadinessScore(string $userId): int
    {
        $days = min($this->daysLogged($userId), 60);
        return (int) round(($days / 60) * 100);
    }

    public function creditStatus(int $score): string
    {
        if ($score <= 33) return 'locked';
        if ($score <= 66) return 'building';
        return 'ready';
    }

    /**
     * Aggregate quick stats across modules.
     */
    public function insights(string $userId): array
    {
        $period = now()->subDays(29)->startOfDay();
        $agg = DB::table('ledger_entries')
            ->where('user_id', $userId)
            ->where('entry_date', '>=', $period)
            ->selectRaw("type, entry_type, COUNT(*) as count, SUM(amount_kobo) as total, SUM(COALESCE(cost_kobo,0)) as cost, COALESCE(SUM(quantity),0) as units")
            ->groupBy('type', 'entry_type')
            ->get();

        $revenue = 0; $expenses = 0; $stock = 0; $cogs = 0; $withdrawals = 0;
        $salesCount = 0; $unitsSold = 0;
        foreach ($agg as $r) {
            if ($r->entry_type === 'withdrawal') { $withdrawals += (int) $r->total; continue; }
            if ($r->type === 'sale') {
                $revenue    += (int) $r->total;
                $cogs       += (int) $r->cost; // frozen COGS on sale entries
                $salesCount += (int) $r->count;
                $unitsSold  += (int) $r->units;
            }
            if ($r->type === 'expense')  $expenses += (int) $r->total;
            if ($r->type === 'stock')    $stock    += (int) $r->total; // purchases
        }

        $gross     = $revenue - $cogs;
        $profit    = $gross - $expenses;
        $netProfit = $profit - $withdrawals;
        $grossMargin = $revenue > 0 ? (int) round(($gross / $revenue) * 100) : 0;

        $debtors = \App\Models\Debtor::where('user_id', $userId)->where('status', 'active')->get();
        $owed = $debtors->sum('balance_kobo');

        // Inventory health: real data from the inventory_items table.
        $inventoryItems = InventoryItem::where('user_id', $userId)->get();
        $movingItemIds = InventoryMovement::where('type', 'sale')
            ->where('created_at', '>=', now()->subDays(30))
            ->whereIn('item_id', $inventoryItems->pluck('id'))
            ->distinct()
            ->pluck('item_id');

        $valueKobo = (int) $inventoryItems?->sum('stock_value_kobo');
        $turningCount = $inventoryItems->whereIn('id', $movingItemIds)->count();
        $deadCount = $inventoryItems->where('quantity', '>', 0)->whereNotIn('id', $movingItemIds)->count();

        // Real cost of goods sold through inventory sales in the period.
        $inventorySoldCost = LedgerEntry::where('user_id', $userId)
            ->where('type', 'sale')
            ->whereNotNull('stock_ref')
            ->where('entry_date', '>=', $period)
            ->sum('cost_kobo');
        $turnoverPct = $valueKobo > 0 ? (int) round(($inventorySoldCost / $valueKobo) * 100) : 0;

        // Margin per sale: sales that carried their own cost of goods.
        $topMargins = LedgerEntry::where('user_id', $userId)
            ->where('type', 'sale')
            ->whereNull('entry_type')
            ->where('entry_date', '>=', $period)
            ->whereNotNull('cost_kobo')
            ->whereColumn('amount_kobo', '>', 'cost_kobo')
            ->orderByRaw('(amount_kobo - cost_kobo) DESC')
            ->limit(5)
            ->get(['label', 'amount_kobo', 'cost_kobo']);

        return [
            'revenue'           => $revenue,
            'expenses'          => $expenses,
            'stock'             => $stock,
            'cogs'              => $cogs,
            'gross_profit'      => $gross,
            'profit'            => $profit,
            'withdrawals'       => $withdrawals,
            'net_profit'        => $netProfit,
            'gross_margin'      => $grossMargin,
            'sales_count'       => $salesCount,
            'units_sold'        => $unitsSold,
            'inventory'         => [
                'value_kobo'   => $valueKobo,
                'items'        => $inventoryItems->count(),
                'turning_count'=> $turningCount,
                'dead_count'   => $deadCount,
                'turnover_pct' => $turnoverPct,
                'low_stock_count' => $inventoryItems->filter->isLowStock()->count(),
                'out_of_stock_count' => $inventoryItems->where('quantity', '=', 0)->count(),
            ],
            'top_margins'       => $topMargins->map(fn ($m) => [
                'label'       => $m->label,
                'amount_kobo' => (int) $m->amount_kobo,
                'cost_kobo'   => (int) $m->cost_kobo,
                'margin_kobo' => (int) $m->amount_kobo - (int) $m->cost_kobo,
            ])->values(),
            'stock_value_kobo'  => $valueKobo,
            'receivables_kobo'  => $owed,
            'active_debtors'    => $debtors->count(),
            'overdue_debtors'   => $debtors->filter(fn ($d) => $d->isOverdue())->count(),
            'cash_flow'         => $this->cashFlow($userId),
        ];
    }

    /**
     * Financial report for a period ('today' | 'week' | 'month' | 'year').
     * All figures derive from frozen transaction data (sale cost_kobo = COGS).
     */
    public function report(string $userId, string $period = 'month'): array
    {
        $from = match ($period) {
            'today' => now()->startOfDay(),
            'week'  => now()->startOfWeek(),
            'month' => now()->startOfMonth(),
            'year'  => now()->startOfYear(),
            default => now()->startOfMonth(),
        };

        $rows = DB::table('ledger_entries')
            ->where('user_id', $userId)
            ->where('entry_date', '>=', $from)
            ->selectRaw("type, entry_type, COUNT(*) as count, SUM(amount_kobo) as total, SUM(COALESCE(cost_kobo,0)) as cost, COALESCE(SUM(quantity),0) as units")
            ->groupBy('type', 'entry_type')
            ->get();

        $revenue = 0; $cogs = 0; $expenses = 0; $withdrawals = 0; $salesCount = 0; $unitsSold = 0;

        foreach ($rows as $r) {
            if ($r->entry_type === 'withdrawal') { $withdrawals += (int) $r->total; continue; }
            if ($r->type === 'sale') {
                $revenue    += (int) $r->total;
                $cogs       += (int) $r->cost;
                $salesCount += (int) $r->count;
                $unitsSold  += (int) $r->units;
            }
            if ($r->type === 'expense') $expenses += (int) $r->total;
        }

        $gross = $revenue - $cogs;

        return [
            'period'        => $period,
            'from'          => $from->toDateString(),
            'to'            => now()->toDateString(),
            'revenue_kobo'  => $revenue,
            'cogs_kobo'     => $cogs,
            'gross_profit_kobo' => $gross,
            'gross_margin'  => $revenue > 0 ? (int) round(($gross / $revenue) * 100) : 0,
            'expenses_kobo' => $expenses,
            'net_profit_kobo' => $gross - $expenses - $withdrawals,
            'withdrawals_kobo' => $withdrawals,
            'sales_count'   => $salesCount,
            'units_sold'    => $unitsSold,
        ];
    }
}
