<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\User;
use App\Services\Tenancy\BusinessProvisioningService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BackfillTenancy extends Command
{
    protected $signature = 'tenancy:backfill
                            {--dry-run : Report what would change without writing}
                            {--chunk=100 : Users processed per chunk}';

    protected $description = 'Attach existing business records to a default business and location';

    /** @var array<string, int> */
    private array $counts = [];

    public function handle(BusinessProvisioningService $provisioning): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $chunk = max(1, (int) $this->option('chunk'));

        $userIds = $this->candidateUserIds();

        if ($userIds === []) {
            $this->info('No users with unscoped business records were found.');

            return self::SUCCESS;
        }

        $this->info(sprintf(
            '%s %d user(s) with unscoped business records%s.',
            $dryRun ? 'Would process' : 'Processing',
            count($userIds),
            $dryRun ? ' (dry run)' : '',
        ));

        foreach (array_chunk($userIds, $chunk) as $ids) {
            foreach (User::withTrashed()->whereIn('id', $ids)->get() as $user) {
                $this->processUser($user, $provisioning, $dryRun);
            }
        }

        $this->newLine();
        $this->table(
            ['Table', 'Rows '.($dryRun ? 'to update' : 'updated')],
            collect($this->counts)
                ->map(fn ($count, $table) => [$table, $count])
                ->values()
                ->all(),
        );

        return self::SUCCESS;
    }

    /** @return list<string> */
    private function candidateUserIds(): array
    {
        $tables = ['ledger_entries', 'inventory_items', 'debtors', 'debtor_payments', 'levy_receipts', 'levy_incidents'];

        $ids = collect();

        foreach ($tables as $table) {
            $ids = $ids->merge(
                DB::table($table)->whereNull('business_id')->whereNotNull('user_id')->distinct()->pluck('user_id')
            );
        }

        $ids = $ids->merge(DB::table('business_profiles')->whereNull('business_id')->pluck('user_id'));

        return $ids->filter()->unique()->values()->all();
    }

    private function processUser(User $user, BusinessProvisioningService $provisioning, bool $dryRun): void
    {
        $membership = $user->memberships()
            ->where('status', 'active')
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->first();

        $business = $membership ? Business::find($membership->business_id) : null;

        if (! $business) {
            if ($dryRun) {
                $this->counts['users needing a default business'] =
                    ($this->counts['users needing a default business'] ?? 0) + 1;

                return;
            }

            $business = $provisioning->ensureForUser($user);
        }

        if (! $business) {
            return;
        }

        $membership ??= $user->membershipFor($business->id);

        $location = BusinessLocation::where('business_id', $business->id)
            ->where('is_active', true)
            ->orderBy('created_at')
            ->first();

        if (! $location) {
            if ($dryRun) {
                $this->counts['locations to create'] = ($this->counts['locations to create'] ?? 0) + 1;

                return;
            }

            $location = BusinessLocation::create([
                'business_id' => $business->id,
                'name' => 'Main Shop',
                'code' => 'MAIN',
                'is_active' => true,
            ]);
        }

        if ($membership && ! $membership->locations()->where('location_id', $location->id)->exists() && ! $dryRun) {
            $membership->locations()->attach($location->id);
        }

        $this->backfillTable('ledger_entries', $user->id, $business->id, $location->id, $dryRun);
        $this->backfillTable('inventory_items', $user->id, $business->id, $location->id, $dryRun);
        $this->backfillTable('debtors', $user->id, $business->id, $location->id, $dryRun);
        $this->backfillTable('debtor_payments', $user->id, $business->id, $location->id, $dryRun);
        $this->backfillTable('levy_receipts', $user->id, $business->id, $location->id, $dryRun);
        $this->backfillTable('levy_incidents', $user->id, $business->id, $location->id, $dryRun);

        $itemIds = DB::table('inventory_items')->where('business_id', $business->id)->pluck('id');

        foreach (['inventory_lots', 'inventory_movements'] as $table) {
            $query = DB::table($table)
                ->whereNull('business_id')
                ->whereIn('item_id', $itemIds);

            $count = (clone $query)->count();

            if ($count > 0) {
                $this->counts[$table] = ($this->counts[$table] ?? 0) + $count;

                if (! $dryRun) {
                    $query->update([
                        'business_id' => $business->id,
                        'location_id' => $location->id,
                        'recorded_by_user_id' => $user->id,
                    ]);
                }
            }
        }

        $profileQuery = DB::table('business_profiles')
            ->where('user_id', $user->id)
            ->whereNull('business_id');
        $profileCount = (clone $profileQuery)->count();

        if ($profileCount > 0) {
            $this->counts['business_profiles'] = ($this->counts['business_profiles'] ?? 0) + $profileCount;

            if (! $dryRun) {
                $profileQuery->update(['business_id' => $business->id]);
            }
        }

        if (! $dryRun) {
            DB::table('user_contexts')->updateOrInsert(
                ['user_id' => $user->id],
                [
                    'id' => DB::table('user_contexts')->where('user_id', $user->id)->value('id') ?: (string) Str::uuid(),
                    'active_business_id' => $business->id,
                    'active_location_id' => $location->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            );
        }
    }

    private function backfillTable(string $table, string $userId, string $businessId, string $locationId, bool $dryRun): void
    {
        $query = DB::table($table)
            ->where('user_id', $userId)
            ->whereNull('business_id');

        $count = (clone $query)->count();

        if ($count === 0) {
            return;
        }

        $this->counts[$table] = ($this->counts[$table] ?? 0) + $count;

        if ($dryRun) {
            return;
        }

        $query->update([
            'business_id' => $businessId,
            'location_id' => $locationId,
            'recorded_by_user_id' => DB::raw('COALESCE(recorded_by_user_id, user_id)'),
        ]);
    }
}
