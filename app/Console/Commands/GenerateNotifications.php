<?php

namespace App\Console\Commands;

use App\Services\NotifierService;
use Illuminate\Console\Command;

class GenerateNotifications extends Command
{
    protected $signature = 'daili:generate-notifications';

    protected $description = 'Generate proactive business-health notifications (credit reminders, ledger nudges, levy alerts)';

    public function handle(NotifierService $notifier): int
    {
        $credit = $notifier->creditOverdueReminders();
        $nudges = $notifier->ledgerConsistencyNudges();
        $levy   = $notifier->levyPatternAlerts();

        $this->info("Generated notifications: {$credit} credit, {$nudges} nudges, {$levy} levy alerts");

        return self::SUCCESS;
    }
}
