<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('debtors', function (Blueprint $table) {
            $table->string('reference_code')->nullable()->after('items');
            $table->index('reference_code');
        });
    }
    public function down(): void
    {
        Schema::table('debtors', function (Blueprint $table) {
            $table->dropIndex(['reference_code']);
            $table->dropColumn('reference_code');
        });
    }
};
