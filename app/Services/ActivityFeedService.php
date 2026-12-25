<?php

namespace App\Services;

use App\Support\CustomerWording;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Carbon;

class ActivityFeedService
{
    public function recent(
        string $userId,
        ?string $businessId = null,
        ?array $locationIds = null,
        ?string $recordedBy = null,
        int $limit = 30,
    ): array {
        $items = [];

        foreach (DB::table('transactions')->where('user_id', $userId)->where('status', '!=', 'failed')->limit(150)->orderByDesc('created_at')->get() as $t) {
            $meta = is_array($t->metadata ?? null) ? $t->metadata : (json_decode((string) ($t->metadata ?? ''), true) ?: []);
            $type = (string) $t->type;
            $direction = in_array($type, ['deposit', 'reversal'], true) ? 'in' : 'out';
            if (in_array($type, ['save', 'auto_save', 'unsave'], true)) {
                $direction = 'neutral';
            }

            $title = match ($type) {
                'deposit' => 'Bank deposit',
                'withdrawal' => 'Bank withdrawal',
                'transfer' => 'Money sent',
                'save', 'auto_save' => 'Savings deposit',
                'unsave' => 'Savings withdrawal',
                'vtu' => $this->vtuTitle($meta),
                'reversal' => 'Transfer reversed',
                default => ucfirst(str_replace('_', ' ', $type)),
            };

            $location = $this->locationName($meta['location_id'] ?? null, $businessId);
            $origin = $this->origin($location, $meta);

            $items[] = [
                'id' => 'tx:'.$t->id,
                'stream' => 'wallet',
                'type' => $type,
                'title' => $title,
                'subtitle' => $this->subtitle((string) ($t->description ?? ''), $origin, $t->status ?? 'completed'),
                'amount_kobo' => (int) $t->amount_kobo,
                'direction' => $direction,
                'status' => (string) ($t->status ?? 'completed'),
                'feature' => $type === 'vtu' ? 'vtu' : ($type === 'deposit' || $type === 'withdrawal' || $type === 'transfer' ? 'history' : 'goals'),
                'location_name' => $location,
                'origin' => $origin,
                'created_at' => Carbon::parse($t->created_at)->toIso8601String(),
                'sort_at' => Carbon::parse($t->created_at)->timestamp,
            ];
        }

        if ($businessId) {
            $ledger = DB::table('ledger_entries')
                ->where('business_id', $businessId)
                ->where('category', '!=', 'vtu');

            if ($locationIds !== null && $locationIds !== []) {
                $ledger->where(function ($q) use ($locationIds) {
                    $q->whereIn('location_id', $locationIds)->orWhereNull('location_id');
                });
            }
            if ($recordedBy) {
                $ledger->where('recorded_by_user_id', $recordedBy);
            }

            $locationNames = $this->locationNames($businessId);

            foreach ($ledger->orderByDesc('entry_date')->limit(150)->get() as $e) {
                $entryType = (string) ($e->entry_type ?? $e->type);
                $type = match ($entryType) {
                    'withdrawal' => 'owner_withdrawal',
                    'sale' => 'sale',
                    'expense' => 'expense',
                    default => 'stock_purchase',
                };
                $location = $locationNames[$e->location_id ?? ''] ?? null;
                $origin = $this->origin($location);

                $items[] = [
                    'id' => 'ledger:'.$e->id,
                    'stream' => 'ledger',
                    'type' => $type,
                    'title' => match ($type) {
                        'sale' => 'Sale recorded',
                        'expense' => 'Business expense',
                        'owner_withdrawal' => 'Owner withdrawal',
                        default => 'Stock purchase',
                    },
                    'subtitle' => $this->subtitle((string) ($e->label ?? ''), $origin),
                    'amount_kobo' => (int) $e->amount_kobo,
                    'direction' => in_array($type, ['sale'], true) ? 'in' : 'out',
                    'status' => 'completed',
                    'feature' => match ($type) {
                        'sale' => 'ledger',
                        'expense' => 'expenses',
                        default => 'ledger',
                    },
                    'location_name' => $location,
                    'origin' => $origin,
                    'created_at' => Carbon::parse($e->entry_date)->toIso8601String(),
                    'sort_at' => Carbon::parse($e->entry_date)->timestamp,
                ];
            }

            $movements = DB::table('inventory_movements as m')
                ->join('inventory_items as i', 'i.id', '=', 'm.item_id')
                ->where('i.user_id', $userId)
                ->select('m.*', 'i.name as item_name');

            if ($locationIds !== null && $locationIds !== []) {
                $movements->leftJoin('ledger_entries as le', 'le.id', '=', 'm.ledger_entry_id')
                    ->where(function ($q) use ($locationIds) {
                        $q->whereIn('le.location_id', $locationIds)->orWhereNull('le.location_id');
                    })
                    ->addSelect('le.location_id as location_id', 'le.business_id as ledger_business_id');
            }

            $locationNames = $locationNames ?? $this->locationNames($businessId);

            foreach ($movements->orderByDesc('m.created_at')->limit(60)->get() as $m) {
                $location = $locationNames[$m->location_id ?? ''] ?? null;
                $origin = $this->origin($location);
                $qty = (int) $m->qty_delta;

                $items[] = [
                    'id' => 'inv:'.$m->id,
                    'stream' => 'inventory',
                    'type' => 'inventory_'.(string) $m->type,
                    'title' => match ($m->type) {
                        'restock' => 'Stock restocked',
                        'sale' => 'Stock sold',
                        default => 'Stock adjusted',
                    },
                    'subtitle' => $this->subtitle(
                        trim(($qty >= 0 ? '+' : '').$qty.' × '.($m->item_name ?? 'item').($m->note ? ' · '.$m->note : '')),
                        $origin
                    ),
                    'amount_kobo' => 0,
                    'direction' => 'neutral',
                    'status' => 'completed',
                    'feature' => 'inventory',
                    'location_name' => $location,
                    'origin' => $origin,
                    'created_at' => Carbon::parse($m->created_at)->toIso8601String(),
                    'sort_at' => Carbon::parse($m->created_at)->timestamp,
                ];
            }

            $payments = DB::table('debtor_payments as p')
                ->join('debtors as d', 'd.id', '=', 'p.debtor_id')
                ->where('p.user_id', $userId)
                ->select('p.*', 'd.name as debtor_name')
                ->orderByDesc('p.paid_at')
                ->limit(60)
                ->get();

            foreach ($payments as $p) {
                $items[] = [
                    'id' => 'credit:'.$p->id,
                    'stream' => 'credit',
                    'type' => 'credit_payment',
                    'title' => 'Credit repayment',
                    'subtitle' => 'Received from '.($p->debtor_name ?: 'a customer')
                        .($p->method ? ' · '.ucfirst($p->method) : ''),
                    'amount_kobo' => (int) $p->amount_kobo,
                    'direction' => 'in',
                    'status' => 'completed',
                    'feature' => 'credit',
                    'location_name' => null,
                    'origin' => null,
                    'created_at' => Carbon::parse($p->paid_at)->toIso8601String(),
                    'sort_at' => Carbon::parse($p->paid_at)->timestamp,
                ];
            }
        }

        usort($items, fn ($a, $b) => $b['sort_at'] <=> $a['sort_at']);

        return collect(array_slice($items, 0, $limit))->map(function ($item) {
            unset($item['sort_at']);
            return $item;
        })->values()->all();
    }

    private function vtuTitle(array $meta): string
    {
        $category = (string) ($meta['category'] ?? 'airtime');
        $provider = (string) ($meta['provider_name'] ?? 'Network');
        $product = (string) ($meta['product_name'] ?? '');

        return match ($category) {
            'data' => $provider.' '.$product.' data',
            'electricity' => $provider.' electricity',
            'cable', 'television' => $provider.' cable',
            default => $provider.' airtime',
        };
    }

    private function locationNames(?string $businessId): array
    {
        if (! $businessId) {
            return [];
        }

        return DB::table('business_locations')
            ->where('business_id', $businessId)
            ->pluck('name', 'id')
            ->map(fn ($name) => $this->storeLabel((string) $name))
            ->all();
    }

    private function locationName(?string $locationId, ?string $businessId): ?string
    {
        if (! $locationId || ! $businessId) {
            return null;
        }

        $name = DB::table('business_locations')
            ->where('business_id', $businessId)
            ->where('id', $locationId)
            ->value('name');

        return $name ? $this->storeLabel((string) $name) : null;
    }

    private function storeLabel(string $name): string
    {
        $name = trim($name);
        if ($name === '') {
            return 'Main Store';
        }
        if (preg_match('/(store|branch|shop|outlet|office)$/i', $name)) {
            return $name;
        }

        return $name.' Store';
    }

    private function origin(?string $location, array $meta = []): ?string
    {
        if ($location) {
            return $location;
        }
        if (! empty($meta['origin']) && is_string($meta['origin'])) {
            return $this->storeLabel($meta['origin']);
        }
        if (! empty($meta['store_name']) && is_string($meta['store_name'])) {
            return $this->storeLabel($meta['store_name']);
        }

        return null;
    }

    private function subtitle(string $description, ?string $origin, ?string $status = null): string
    {
        $parts = array_filter([trim((string) CustomerWording::clean($description)), $origin, $status === 'failed' ? 'Failed' : null]);

        return implode(' · ', $parts);
    }
}
