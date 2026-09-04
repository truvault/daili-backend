<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration {
    public function up(): void
    {
        $debtors = DB::table('debtors')->whereNull('reference_code')->get(['id']);

        foreach ($debtors as $debtor) {
            do {
                $code = 'DR-' . strtoupper(Str::random(6));
            } while (DB::table('debtors')->where('reference_code', $code)->exists());

            DB::table('debtors')->where('id', $debtor->id)->update(['reference_code' => $code]);
        }
    }

    public function down(): void
    {
        // No-op: generated codes are intentionally not reverted.
    }
};
