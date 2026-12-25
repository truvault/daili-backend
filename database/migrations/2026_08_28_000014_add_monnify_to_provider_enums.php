<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private function statements(): array
    {
        return [
            'ALTER TABLE transactions MODIFY `provider` ENUM(\'paystack\',\'flutterwave\',\'internal\',\'monnify\') NOT NULL DEFAULT \'internal\'',
            'ALTER TABLE virtual_accounts MODIFY `provider` ENUM(\'paystack\',\'flutterwave\',\'monnify\') NOT NULL',
        ];
    }

    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        foreach ($this->statements() as $sql) {
            DB::statement($sql);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        $down = [
            'ALTER TABLE transactions MODIFY `provider` ENUM(\'paystack\',\'flutterwave\',\'internal\') NOT NULL DEFAULT \'internal\'',
            'ALTER TABLE virtual_accounts MODIFY `provider` ENUM(\'paystack\',\'flutterwave\') NOT NULL',
        ];
        foreach ($down as $sql) {
            DB::statement($sql);
        }
    }
};
