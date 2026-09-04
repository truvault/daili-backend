<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class CopySqliteToMysql extends Command
{
    protected $signature = 'daili:copy-sqlite-to-mysql';

    protected $description = 'Copy all application data from the sqlite connection into the mysql connection (destructive on mysql).';

    // Parent tables first so foreign keys resolve.
    private const TABLES = [
        'users',
        'wallets',
        'virtual_accounts',
        'savings_goals',
        'streaks',
        'auto_save_configs',
        'transactions',
        'personal_access_tokens',
        'otp_codes',
        'notifications',
        'bank_accounts',
        'business_profiles',
        'ledger_entries',
        'debtors',
        'debtor_payments',
        'levy_receipts',
        'levy_incidents',
    ];

    public function handle(): int
    {
        $source = DB::connection('sqlite');
        $target = DB::connection('mysql');

        $target->statement('SET FOREIGN_KEY_CHECKS=0');

        foreach (self::TABLES as $table) {
            $sourceCols = $source->select("PRAGMA table_info(`{$table}`)");
            if (empty($sourceCols)) {
                $this->warn("Table `{$table}` not present in sqlite, skipping.");
                continue;
            }

            $cols = array_map(fn ($c) => $c->name, $sourceCols);
            $colList = implode(', ', array_map(fn ($c) => "`{$c}`", $cols));
            $bindList = implode(', ', array_fill(0, count($cols), '?'));

            $target->statement("DELETE FROM `{$table}`");

            $rows = $source->select("SELECT * FROM `{$table}`");
            foreach ($rows as $row) {
                $values = array_map(function ($col) use ($row) {
                    return $row->{$col} ?? null;
                }, $cols);

                try {
                    $target->insert(
                        "INSERT INTO `{$table}` ({$colList}) VALUES ({$bindList})",
                        $values
                    );
                } catch (\Throwable $e) {
                    $this->error("[{$table}] insert failed for id=" . ($row->id ?? '?') . ': ' . $e->getMessage());
                }
            }

            $this->info("[{$table}] copied " . count($rows) . " rows.");
        }

        $target->statement('SET FOREIGN_KEY_CHECKS=1');

        $this->info('Data copy complete.');

        return self::SUCCESS;
    }
}
