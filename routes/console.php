<?php

use App\Jobs\{RunAutoSaveJob, CheckStreakRiskJob};
use Illuminate\Support\Facades\{Schedule, Log};

/*
|--------------------------------------------------------------------------
| DAILI Scheduled Tasks
|--------------------------------------------------------------------------
| Laravel 12 uses Schedule facade directly in routes/console.php
*/

// Auto-save: runs every day at 7:00 AM West Africa Time (WAT = UTC+1)
Schedule::job(new RunAutoSaveJob)
    ->dailyAt('06:00')
    ->name('daili:auto-save')
    ->withoutOverlapping()
    ->onFailure(fn() => \Log::error('AutoSave job failed'));

Schedule::job(new CheckStreakRiskJob)
    ->dailyAt('21:00')
    ->name('daili:streak-check')
    ->withoutOverlapping();

// Business-health notifications (credit reminders, ledger nudges, levy alerts)
Schedule::command('daili:generate-notifications')
    ->dailyAt('08:00')
    ->name('daili:notifications')
    ->withoutOverlapping();

// Clean up expired OTP codes daily at midnight
Schedule::command('model:prune', ['--model' => 'App\Models\OtpCode'])
    ->daily()
    ->name('daili:prune-otps');
