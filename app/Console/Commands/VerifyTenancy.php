<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\UserContext;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class VerifyTenancy extends Command
{
    protected $signature = 'tenancy:verify';

    protected $description = 'Check tenant integrity after migration and backfill';

    public function handle(): int
    {
        $failures = [];
        $tables = ['ledger_entries', 'inventory_items', 'debtors', 'debtor_payments', 'levy_receipts', 'levy_incidents'];

        foreach ($tables as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $unscoped = DB::table($table)->whereNull('business_id')->count();
            if ($unscoped > 0) {
                $failures[] = "{$table}: {$unscoped} row(s) still missing business_id";
            }
        }

        $businesses = Business::all();
        foreach ($businesses as $business) {
            $owner = BusinessMembership::where('business_id', $business->id)
                ->where('role', 'owner')
                ->where('status', 'active')
                ->exists();

            if (! $owner) {
                $failures[] = "Business {$business->id} has no active owner membership";
            }

            $locations = DB::table('business_locations')
                ->where('business_id', $business->id)
                ->where('is_active', true)
                ->count();

            if ($locations === 0) {
                $failures[] = "Business {$business->id} has no active location";
            }
        }

        $invalidContexts = UserContext::whereNotNull('active_business_id')
            ->get()
            ->filter(function (UserContext $context) {
                if (! Business::whereKey($context->active_business_id)->exists()) {
                    return true;
                }

                return $context->active_location_id
                    && ! DB::table('business_locations')
                        ->where('id', $context->active_location_id)
                        ->where('business_id', $context->active_business_id)
                        ->exists();
            });

        foreach ($invalidContexts as $context) {
            $failures[] = "UserContext {$context->id} points at a missing business/location";
        }

        $duplicateMemberships = DB::table('business_memberships')
            ->select('business_id', 'user_id', DB::raw('COUNT(*) as c'))
            ->groupBy('business_id', 'user_id')
            ->having('c', '>', 1)
            ->get();

        foreach ($duplicateMemberships as $duplicate) {
            $failures[] = "Duplicate membership for business {$duplicate->business_id} / user {$duplicate->user_id}";
        }

        if ($failures === []) {
            $this->info('Tenancy verification passed.');

            return self::SUCCESS;
        }

        $this->error('Tenancy verification found problems:');
        foreach ($failures as $failure) {
            $this->line(' - '.$failure);
        }

        return self::FAILURE;
    }
}
