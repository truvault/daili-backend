<?php

namespace App\Services;

use App\Models\Debtor;
use App\Models\LevyIncident;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * Centralized generation of proactive in-app notifications for the
 * Business Health modules (credit reminders, ledger nudges, levy alerts).
 *
 * Each generator is idempotent per user+type per day so a single daily
 * schedule run does not spam the same user.
 */
class NotifierService
{
    /**
     * Create a new notification, guarded against duplicates of the same
     * type for the same user on the same calendar day.
     */
    public function notifyOnce(User $user, string $type, string $title, string $message, array $data = []): bool
    {
        $already = Notification::where('user_id', $user->id)
            ->where('type', $type)
            ->whereDate('created_at', today())
            ->exists();

        if ($already) {
            return false;
        }

        Notification::createForUser($user, $type, $title, $message, $data);

        $prefs = $user->notification_preferences ?? [];
        $pushEnabled = ($prefs['push'] ?? true) !== false;
        if ($pushEnabled && $user->fcm_token) {
            try {
                app(\App\Services\PushService::class)->send($user->fcm_token, $title, $message, ['type' => $type]);
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error('Push send failed for user ' . $user->id . ': ' . $e->getMessage());
            }
        }

        // Email channel
        $emailEnabled = ($prefs['email'] ?? true) !== false;
        if ($emailEnabled && $user->email) {
            try {
                Mail::to($user->email)->send(new \App\Mail\AppNotificationMail($title, $message, $type));
            } catch (\Throwable $e) {
                Log::error('Notification email failed for user ' . $user->id . ': ' . $e->getMessage());
            }
        }

        return true;
    }

    /**
     * Remind business users about customers whose credit is overdue and has
     * not been reminded yet today.
     */
    public function creditOverdueReminders(): int
    {
        $sent = 0;

        $debtorGroup = Debtor::with('user')
            ->where('status', 'active')
            ->whereNotNull('due_date')
            ->where('due_date', '<', today())
            ->get()
            ->filter(fn (Debtor $d) => $d->user && $d->isOverdue())
            ->groupBy('user_id');

        foreach ($debtorGroup as $userId => $debtors) {
            $user = $debtors->first()->user;
            if (!$user) continue;

            $count = $debtors->count();
            $top = $debtors->sortByDesc('balance_kobo')->first();
            $this->notifyOnce(
                $user,
                'credit_overdue',
                $count === 1
                    ? "Credit overdue: {$top->name}"
                    : "{$count} customers owe you (overdue)",
                $count === 1
                    ? "{$top->name} is overdue. Tap Remind to chase this debt."
                    : "You have {$count} overdue debts. Send reminders to get paid.",
                ['debtor_id' => $top->id]
            );

            $sent++;
        }

        return $sent;
    }

    /**
     * Nudge business users who have not logged a ledger entry in 3+ days,
     * since consistency drives the credit-readiness score.
     */
    public function ledgerConsistencyNudges(): int
    {
        $sent = 0;

        $users = User::whereHas('businessProfile')->get();

        foreach ($users as $user) {
            $lastEntry = $user->ledgerEntries()->max('entry_date');
            if ($lastEntry && $lastEntry >= now()->subDays(3)) {
                continue;
            }

            if ($this->notifyOnce(
                $user,
                'ledger_nudge',
                'Keep your business records current',
                $lastEntry
                    ? 'It has been a few days since your last entry. Log your latest sales to keep your records up to date.'
                    : 'Start logging your daily sales to track your business performance.',
                []
            )) {
                $sent++;
            }
        }

        return $sent;
    }

    /**
     * Aggregate nearby levy reports into actionable hotspot alerts. A demander
     * or location seen 3+ times in the last 7 days triggers an alert to
     * business users (simplified: all business users).
     */
    public function levyPatternAlerts(): int
    {
        $patterns = [];

        $recent = LevyIncident::where('incident_at', '>=', now()->subDays(7))->get();

        foreach ($recent->where('demander')->groupBy('demander') as $demander => $rows) {
            if ($rows->count() >= 3) {
                $patterns[] = "Levy demand resurfaces — \"$demander\" seen {$rows->count()}× near "
                    . ($rows->first()->location ?: 'your area');
            }
        }

        foreach ($recent->where('location')->groupBy('location') as $location => $rows) {
            if ($rows->count() >= 3) {
                $patterns[] = "Levy hotspot nearby — {$rows->count()} reports near \"$location\"";
            }
        }

        if (count($patterns) === 0) {
            return 0;
        }

        $users = User::whereHas('businessProfile')->get();
        $sent = 0;

        foreach ($users as $user) {
            foreach (array_slice($patterns, 0, 2) as $message) {
                if ($this->notifyOnce($user, 'levy_alert', 'Community levy alert', $message, [])) {
                    $sent++;
                }
            }
        }

        return $sent;
    }
}
