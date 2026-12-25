<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BusinessLocation;
use App\Models\Debtor;
use App\Models\DebtorPayment;
use App\Models\LedgerEntry;
use App\Models\LevyIncident;
use App\Models\LevyReceipt;
use App\Services\BusinessService;
use App\Services\InventoryService;
use App\Services\Tenancy\AuditLogger;
use App\Support\BusinessScope;
use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BusinessController extends Controller
{
    public function __construct(
        private BusinessService $service,
        private InventoryService $inventory,
        private AuditLogger $audit,
    ) {}

    // ── Profile ────────────────────────────────────────────────

    public function profile(Request $request)
    {
        $profile = $request->user()->businessProfile()->first();
        $context = $this->tenant();

        return response()->json([
            'profile' => $profile,
            'business' => $context->business() ? [
                'id' => $context->business()->id,
                'name' => $context->business()->name,
                'business_type' => $context->business()->business_type,
                'currency' => $context->business()->currency,
            ] : null,
            'location' => $context->location() ? [
                'id' => $context->location()->id,
                'name' => $context->location()->name,
                'code' => $context->location()->code,
            ] : null,
        ]);
    }

    public function saveProfile(Request $request)
    {
        $this->authorizePermission(Permissions::BUSINESS_VIEW);

        $data = $request->validate([
            'business_name' => 'required|string|min:1|max:120',
            'business_type' => 'nullable|string|max:60',
            'currency' => 'nullable|string|max:8',
            'location' => 'nullable|string|max:120',
        ]);

        $context = $this->tenant();
        $profile = $request->user()->businessProfile()->firstOrNew();
        $profile->fill([
            'user_id' => $request->user()->id,
            'business_id' => $context->businessId(),
            'business_name' => $data['business_name'],
            'business_type' => $data['business_type'] ?? $profile->business_type,
            'currency' => $data['currency'] ?? $profile->currency ?? 'NGN',
            'location' => $data['location'] ?? $profile->location,
        ])->save();

        $context->business()->update([
            'name' => $data['business_name'],
            'business_type' => $data['business_type'] ?? $context->business()->business_type,
            'currency' => $data['currency'] ?? $context->business()->currency,
        ]);

        if (array_key_exists('location', $data) && $context->location()) {
            $context->location()->update(['address' => $data['location']]);
        }

        $this->audit->log('business.profile.updated', $context->business(), null, [
            'business_name' => $data['business_name'],
            'business_type' => $data['business_type'] ?? null,
            'currency' => $data['currency'] ?? null,
        ]);

        return response()->json(['profile' => $profile]);
    }

    // ── Ledger ─────────────────────────────────────────────────

    public function ledgerIndex(Request $request)
    {
        $this->authorizePermission(Permissions::LEDGER_VIEW);

        $scope = $this->readScope();
        $query = LedgerEntry::where('business_id', $scope->businessId);

        if (! $scope->appliesToAllLocations()) {
            $query->where('location_id', $scope->locationId);
        }

        $this->applyLedgerVisibility($query);

        if ($request->has('type') && in_array($request->type, LedgerEntry::TYPES)) {
            $query->where('type', $request->type);
        }

        // Day filter: `today` (default), or a date
        if ($request->has('date')) {
            $query->whereDate('entry_date', $request->date);
        } elseif (! $request->has('all')) {
            $query->whereDate('entry_date', now()->toDateString());
        }

        $entries = $query->orderByDesc('entry_date')->limit(100)->get();

        return response()->json([
            'entries' => $entries,
            'summary' => $this->service->dailySummary($scope, null, $this->ledgerRecordedBy()),
        ]);
    }

    public function ledgerStore(Request $request)
    {
        $data = $request->validate([
            'type' => 'required|in:sale,expense,stock',
            'entry_type' => 'nullable|in:sale,expense,stock,withdrawal',
            'label' => 'required_without:inventory_id|string|max:120',
            'amount' => 'nullable|numeric|min:0.01',
            'qty' => 'nullable|integer|min:1',
            'unit_price' => 'nullable|numeric|min:0.01',
            'cost' => 'required_if:type,stock|nullable|numeric|min:0.01',
            'stock_ref' => 'nullable|string|max:120',
            'category' => 'nullable|string|max:60',
            'entry_date' => 'nullable|date',
            'note' => 'nullable|string|max:255',
            'inventory_id' => 'nullable|uuid',
            'qty_sold' => 'nullable|integer|min:1',
            'location_id' => 'nullable|uuid',
            'idempotency_key' => 'nullable|string|max:80',
        ]);

        $entryType = $data['entry_type'] ?? $data['type'];

        match (true) {
            $entryType === 'withdrawal' => $this->authorizePermission(Permissions::LEDGER_WITHDRAW),
            $data['type'] === 'sale' => $this->authorizePermission(Permissions::LEDGER_SALE),
            default => $this->authorizePermission(Permissions::LEDGER_EXPENSE),
        };

        $scope = $this->writeScope($request);
        $businessId = $scope->businessId;
        $idempotencyKey = $data['idempotency_key'] ?? null;

        if ($idempotencyKey) {
            $existing = LedgerEntry::where('business_id', $businessId)
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existing) {
                return response()->json([
                    'entry' => $existing,
                    'summary' => $this->service->dailySummary($scope, null, $this->ledgerRecordedBy()),
                    'idempotent' => true,
                ]);
            }
        }

        // Inventory-based sale: record via the inventory service so stock is
        // validated and decremented, and a movement is logged.
        if (! empty($data['inventory_id']) && ($data['type'] ?? '') === 'sale') {
            $this->authorizePermission(Permissions::INVENTORY_SELL);

            try {
                $entry = $this->inventory->sell(
                    $request->user(),
                    $scope,
                    $data['inventory_id'],
                    (int) ($data['qty_sold'] ?? $data['qty'] ?? 1),
                    $data['unit_price'] ?? null,
                    $data['note'] ?? null,
                );
            } catch (\DomainException $e) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            if ($idempotencyKey) {
                $entry->update(['idempotency_key' => $idempotencyKey]);
            }

            $this->audit->log('ledger.sale_recorded', $entry, null, ['amount_kobo' => $entry->amount_kobo]);

            return response()->json([
                'entry' => $entry,
                'summary' => $this->service->dailySummary($scope, null, $this->ledgerRecordedBy()),
            ], 201);
        }

        // Owner withdrawal: modeled as an expense record with a withdrawal marker
        // so it never pollutes sales/expense/stock aggregates in dailies or score.
        if ($entryType === 'withdrawal') {
            $data['type'] = 'expense';
            $data['label'] = 'Owner withdrawal'.(isset($data['label']) && $data['label'] !== 'Owner withdrawal' ? ': '.$data['label'] : '');
        }

        // Quantity + unit price are server-authoritative for the amount.
        if (isset($data['qty']) && isset($data['unit_price'])) {
            $data['amount'] = (float) $data['qty'] * (float) $data['unit_price'];
        }

        $amountKobo = isset($data['amount']) ? (int) round((float) $data['amount'] * 100) : null;
        if (! $amountKobo) {
            return response()->json(['message' => 'Enter a valid amount (or quantity and unit price).'], 422);
        }

        $entry = LedgerEntry::create([
            'user_id' => $request->user()->id,
            'business_id' => $businessId,
            'location_id' => $scope->locationId,
            'recorded_by_user_id' => $request->user()->id,
            'idempotency_key' => $idempotencyKey,
            'type' => $data['type'],
            'entry_type' => $entryType,
            'label' => $data['label'],
            'amount_kobo' => $amountKobo,
            'cost_kobo' => isset($data['cost']) ? (int) round((float) $data['cost'] * 100) : null,
            'quantity' => $data['qty'] ?? null,
            'unit_price_kobo' => isset($data['unit_price']) ? (int) round((float) $data['unit_price'] * 100) : null,
            'stock_ref' => $data['stock_ref'] ?? null,
            'category' => $data['category'] ?? null,
            'entry_date' => $data['entry_date'] ?? now(),
            'note' => $data['note'] ?? null,
        ]);

        $this->audit->log('ledger.'.$entryType.'_recorded', $entry, null, ['amount_kobo' => $amountKobo]);

        return response()->json([
            'entry' => $entry,
            'summary' => $this->service->dailySummary($scope, null, $this->ledgerRecordedBy()),
        ], 201);
    }

    public function ledgerDestroy(Request $request, string $id)
    {
        $this->authorizePermission(Permissions::LEDGER_DELETE);

        $scope = $this->readScope();
        $query = LedgerEntry::where('business_id', $scope->businessId);

        if (! $scope->appliesToAllLocations()) {
            $query->where('location_id', $scope->locationId);
        }

        $entry = $query->findOrFail($id);
        $before = $entry->toArray();
        $entry->delete();

        $this->audit->log('ledger.deleted', $entry, $before, null);

        return response()->json(['message' => 'Entry deleted.']);
    }

    // ── Credit Book ────────────────────────────────────────────

    public function creditIndex(Request $request)
    {
        $this->authorizePermission(Permissions::CREDIT_VIEW);
        $scope = $this->readScope();

        $query = Debtor::where('business_id', $scope->businessId);

        if (! $scope->appliesToAllLocations()) {
            $query->where('location_id', $scope->locationId);
        }

        if (! $this->tenant()->can(Permissions::LEDGER_VIEW_ALL)) {
            $query->where('recorded_by_user_id', $request->user()->id);
        }

        $debtors = $query->orderByDesc('created_at')->get()->map(fn ($d) => $this->debtorShape($d));

        $active = collect($debtors)->where('status', 'active');
        $totalOwed = collect($active)->sum('balance_kobo');
        $overdue = collect($active)->filter(fn ($d) => $d['is_overdue'])->count();

        return response()->json([
            'debtors' => $debtors,
            'summary' => [
                'total_owed_kobo' => $totalOwed,
                'active_count' => count($active),
                'overdue_count' => $overdue,
            ],
        ]);
    }

    public function creditStore(Request $request)
    {
        $this->authorizePermission(Permissions::CREDIT_MANAGE);

        $data = $request->validate([
            'name' => 'required|string|max:120',
            'phone' => 'nullable|string|max:20',
            'items' => 'nullable|string|max:255',
            'amount' => 'required|numeric|min:0.01',
            'due_date' => 'nullable|date',
            'location_id' => 'nullable|uuid',
        ]);

        $scope = $this->writeScope($request);
        $amountKobo = (int) round((float) $data['amount'] * 100);

        $debtor = Debtor::create([
            'user_id' => $request->user()->id,
            'business_id' => $scope->businessId,
            'location_id' => $scope->locationId,
            'recorded_by_user_id' => $request->user()->id,
            'name' => $data['name'],
            'phone' => $data['phone'] ?? null,
            'items' => $data['items'] ?? null,
            'reference_code' => $this->generateDebtorReference($scope->businessId),
            'amount_kobo' => $amountKobo,
            'balance_kobo' => $amountKobo,
            'due_date' => $data['due_date'] ?? null,
        ]);

        $this->audit->log('credit.debtor_created', $debtor, null, ['amount_kobo' => $amountKobo]);

        return response()->json(['debtor' => $this->debtorShape($debtor)], 201);
    }

    public function creditPayment(Request $request, string $id)
    {
        $this->authorizePermission(Permissions::CREDIT_MANAGE);
        $scope = $this->readScope();

        $query = Debtor::where('business_id', $scope->businessId);
        if (! $scope->appliesToAllLocations()) {
            $query->where('location_id', $scope->locationId);
        }
        $debtor = $query->findOrFail($id);

        $data = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'note' => 'nullable|string|max:255',
        ]);

        $amountKobo = (int) round((float) $data['amount'] * 100);

        if ($amountKobo > $debtor->balance_kobo) {
            return response()->json(['message' => 'Payment exceeds outstanding balance.'], 422);
        }

        $payment = DebtorPayment::create([
            'debtor_id' => $debtor->id,
            'user_id' => $request->user()->id,
            'business_id' => $debtor->business_id,
            'location_id' => $debtor->location_id,
            'recorded_by_user_id' => $request->user()->id,
            'amount_kobo' => $amountKobo,
            'paid_at' => now(),
            'note' => $data['note'] ?? null,
        ]);

        $debtor->balance_kobo -= $amountKobo;
        if ($debtor->balance_kobo <= 0) {
            $debtor->balance_kobo = 0;
            $debtor->status = 'settled';
            $debtor->settled_at = now();
        }
        $debtor->save();

        // Inter-module automation: recording a credit payment also logs a sale entry
        // in the Smart Ledger, which is counted toward the day's "days logged"
        // (and therefore the credit-readiness score).
        LedgerEntry::create([
            'user_id' => $request->user()->id,
            'business_id' => $debtor->business_id,
            'location_id' => $debtor->location_id,
            'recorded_by_user_id' => $request->user()->id,
            'type' => 'sale',
            'label' => 'Credit payment: '.$debtor->name,
            'amount_kobo' => $amountKobo,
            'category' => 'credit',
            'entry_date' => now(),
            'note' => $data['note'] ?? ('Collected '.$debtor->items),
        ]);

        $this->audit->log('credit.payment_recorded', $payment, null, ['amount_kobo' => $amountKobo]);

        return response()->json([
            'debtor' => $this->debtorShape($debtor->fresh()),
            'payment' => $payment,
        ]);
    }

    public function creditDestroy(Request $request, string $id)
    {
        $this->authorizePermission(Permissions::CREDIT_MANAGE);
        $scope = $this->readScope();

        $query = Debtor::where('business_id', $scope->businessId);
        if (! $scope->appliesToAllLocations()) {
            $query->where('location_id', $scope->locationId);
        }

        $debtor = $query->findOrFail($id);
        $before = $debtor->toArray();
        $debtor->delete();

        $this->audit->log('credit.debtor_removed', $debtor, $before, null);

        return response()->json(['message' => 'Debtor removed.']);
    }

    private function generateDebtorReference(string $businessId): string
    {
        do {
            $code = 'DR-'.strtoupper(Str::random(6));
        } while (Debtor::where('business_id', $businessId)->where('reference_code', $code)->exists());

        return $code;
    }

    private function debtorShape(Debtor $d): array
    {
        return [
            'id' => $d->id,
            'business_id' => $d->business_id,
            'location_id' => $d->location_id,
            'name' => $d->name,
            'phone' => $d->phone,
            'items' => $d->items,
            'reference_code' => $d->reference_code,
            'amount_kobo' => $d->amount_kobo,
            'balance_kobo' => $d->balance_kobo,
            'due_date' => $d->due_date?->toDateString(),
            'status' => $d->status,
            'is_overdue' => $d->isOverdue(),
            'settled_at' => $d->settled_at?->toDateTimeString(),
            'reminder_count' => $d->reminder_count,
            'last_reminded_at' => $d->last_reminded_at?->toDateTimeString(),
            'created_at' => $d->created_at->toDateTimeString(),
        ];
    }

    /**
     * Mark that a reminder has been sent (in-app, SMS, or WhatsApp) for this debtor.
     */
    public function creditRemind(Request $request, string $id)
    {
        $this->authorizePermission(Permissions::CREDIT_MANAGE);
        $scope = $this->readScope();

        $query = Debtor::where('business_id', $scope->businessId);
        if (! $scope->appliesToAllLocations()) {
            $query->where('location_id', $scope->locationId);
        }

        $debtor = $query->findOrFail($id);
        $debtor->increment('reminder_count');
        $debtor->update(['last_reminded_at' => now()]);

        // Build a ready-to-share reminder message (channel-agnostic; the client
        // decides whether to open WhatsApp or copy to SMS).
        $balance = $debtor->balance_kobo / 100;
        $items = $debtor->items ?? 'your purchase';
        $due = $debtor->due_date?->toDateString() ?? 'earlier this month';

        return response()->json([
            'debtor' => $this->debtorShape($debtor->fresh()),
            'template' => "Hi {$debtor->name}, this is a friendly reminder that your outstanding of N".number_format($balance, 2)." for {$items} (due {$due}) is still pending. Kindly settle at your earliest convenience. Thank you!",
        ]);
    }

    // ── Levy Shield ────────────────────────────────────────────

    public function shieldIndex(Request $request)
    {
        $this->authorizePermission(Permissions::SHIELD_VIEW);
        $scope = $this->readScope();

        $receiptsQuery = LevyReceipt::where('business_id', $scope->businessId);
        if (! $scope->appliesToAllLocations()) {
            $receiptsQuery->where('location_id', $scope->locationId);
        }
        $receipts = $receiptsQuery->orderByDesc('created_at')->limit(20)->get();

        // Community log: anonymized, last 7 days, limit 50, scoped to this business.
        $incidentQuery = LevyIncident::where('business_id', $scope->businessId)
            ->where('incident_at', '>=', now()->subDays(7));

        if (! $scope->appliesToAllLocations() && ! $this->tenant()->can(Permissions::LEDGER_VIEW_ALL)) {
            $incidentQuery->where('location_id', $scope->locationId);
        }

        $incidentRows = $incidentQuery->orderByDesc('incident_at')->limit(50)->get();

        $incidents = $incidentRows->map(fn ($i) => [
            'id' => $i->id,
            'amount_kobo' => $i->amount_kobo,
            'demander' => $i->demander,
            'location' => $i->location,
            'incident_at' => $i->incident_at->toDateTimeString(),
            'is_anonymous' => true,
        ]);

        // Pattern detection: has a demander or location appeared 3+ times in 7 days?
        $patterns = [];
        $byDemander = $incidentRows->where('demander')->groupBy('demander');
        foreach ($byDemander as $demander => $rows) {
            if ($rows->count() >= 3) {
                $patterns[] = [
                    'type' => 'recurring_demander',
                    'label' => 'Increased activity from "'.$demander.'"',
                    'location' => $rows->first()->location,
                    'count' => $rows->count(),
                ];
            }
        }
        $byLocation = $incidentRows->where('location')->groupBy('location');
        foreach ($byLocation as $location => $rows) {
            if ($rows->count() >= 3) {
                $patterns[] = [
                    'type' => 'hotspot',
                    'label' => 'Levy hotspot near '.$location,
                    'location' => $location,
                    'count' => $rows->count(),
                ];
            }
        }

        return response()->json([
            'receipts' => $receipts,
            'incidents' => $incidents,
            'patterns' => array_slice($patterns, 0, 3),
        ]);
    }

    public function receiptStore(Request $request)
    {
        $this->authorizePermission(Permissions::SHIELD_MANAGE);

        $data = $request->validate([
            'amount' => 'nullable|numeric|min:0.01',
            'demander' => 'nullable|string|max:120',
            'location' => 'nullable|string|max:120',
            'location_id' => 'nullable|uuid',
        ]);

        $scope = $this->writeScope($request);
        $reference = strtoupper(Str::random(5));
        $amountKobo = isset($data['amount']) ? (int) round((float) $data['amount'] * 100) : null;

        $receipt = LevyReceipt::create([
            'user_id' => $request->user()->id,
            'business_id' => $scope->businessId,
            'location_id' => $scope->locationId,
            'recorded_by_user_id' => $request->user()->id,
            'reference_code' => $reference,
            'verification_hash' => substr(hash('sha256', $reference.'|'.$request->user()->id.'|'.($amountKobo ?? '')), 0, 12),
            'amount_kobo' => $amountKobo,
            'demander' => $data['demander'] ?? null,
            'location' => $data['location'] ?? null,
            'paid_at' => now(),
        ]);

        $this->audit->log('shield.receipt_recorded', $receipt, null, ['amount_kobo' => $amountKobo]);

        return response()->json(['receipt' => $receipt], 201);
    }

    public function incidentStore(Request $request)
    {
        $this->authorizePermission(Permissions::SHIELD_MANAGE);

        $data = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'demander' => 'nullable|string|max:120',
            'location' => 'nullable|string|max:120',
            'location_id' => 'nullable|uuid',
        ]);

        $scope = $this->writeScope($request);

        $incident = LevyIncident::create([
            'user_id' => $request->user()->id,
            'business_id' => $scope->businessId,
            'location_id' => $scope->locationId,
            'recorded_by_user_id' => $request->user()->id,
            'amount_kobo' => (int) round((float) $data['amount'] * 100),
            'demander' => $data['demander'] ?? null,
            'location' => $data['location'] ?? null,
            'is_anonymous' => true,
            'incident_at' => now(),
        ]);

        $this->audit->log('shield.incident_recorded', $incident, null, ['amount_kobo' => $incident->amount_kobo]);

        return response()->json(['incident' => $incident], 201);
    }

    // ── Insights ───────────────────────────────────────────────

    public function insights(Request $request)
    {
        $this->authorizePermission(Permissions::REPORTS_VIEW);
        $scope = $this->readScope();

        return response()->json([
            'insights' => $this->service->insights($scope, $this->ledgerRecordedBy()),
        ]);
    }

    public function report(Request $request)
    {
        $this->authorizePermission(Permissions::REPORTS_VIEW);
        $data = $request->validate(['period' => 'nullable|in:today,week,month,year']);
        $scope = $this->readScope();

        return response()->json([
            'report' => $this->service->report($scope, $data['period'] ?? 'month', $this->ledgerRecordedBy()),
        ]);
    }

    public function consolidatedReport(Request $request)
    {
        $this->authorizePermission(Permissions::REPORTS_CONSOLIDATED);
        $data = $request->validate(['period' => 'nullable|in:today,week,month,year']);
        $period = $data['period'] ?? 'month';
        $context = $this->tenant();

        $locations = BusinessLocation::where('business_id', $context->businessId())
            ->where('is_active', true)
            ->whereIn('id', $context->locationIds())
            ->orderBy('name')
            ->get();

        // Consolidated totals must span every location this member can see,
        // even when they are currently working in a single-location context.
        $scope = new BusinessScope(
            businessId: $context->businessId(),
            locationId: null,
            userId: $context->user()?->id,
            allLocations: true,
            locationIds: $context->locationIds(),
        );

        return response()->json([
            'report' => $this->service->report($scope, $period, $this->ledgerRecordedBy()),
            'locations' => $this->service->locationBreakdown($scope, $period, $locations, $this->ledgerRecordedBy()),
        ]);
    }
}
