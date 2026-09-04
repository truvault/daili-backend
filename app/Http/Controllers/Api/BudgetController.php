<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use Illuminate\Http\Request;

class BudgetController extends Controller
{
    /**
     * Return the daily spend budget alongside actual spending, compared
     * cumulatively (never a single extrapolated daily figure).
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $daily = (int) ($user->daily_spend_budget_kobo ?? 0);
        $days = 30;

        $budget = $this->budget($user->id, $days);

        return response()->json([
            'budget' => [
                'daily_budget_kobo' => $daily,
                'has_budget'        => $daily > 0,
                'today'             => $this->today($budget),
                'overview'          => $this->overview($budget, $daily),
                'period'            => $this->period($budget, $daily),
            ],
        ]);
    }

    public function update(Request $request)
    {
        $request->validate([
            'daily_amount' => 'required|numeric|min:0',
        ]);

        $kobo = (int) round((float) $request->input('daily_amount') * 100);
        $request->user()->update(['daily_spend_budget_kobo' => $kobo]);

        return response()->json([
            'message' => 'Budget updated.',
            'daily_budget_kobo' => $kobo,
        ]);
    }

    /**
     * Fetch daily cumulative "spending" = sum of withdrawal-type transactions,
     * one row per day over the last N days.
     */
    protected function budget(string $userId, int $days): array
    {
        $since = now()->subDays($days - 1)->startOfDay();

        $rows = Transaction::where('user_id', $userId)
            ->where('type', 'withdrawal')
            ->where('created_at', '>=', $since)
            ->selectRaw("DATE(created_at) as d, SUM(amount_kobo) as spent")
            ->groupBy('d')
            ->orderBy('d')
            ->pluck('spent', 'd');

        $out = [];
        $running = 0;
        for ($i = 0; $i < $days; $i++) {
            $date = now()->subDays($days - 1)->addDays($i)->startOfDay();
            $key = $date->toDateString();
            $running += (int) ($rows[$key] ?? 0);
            $out[] = [
                'label' => $date->format('M j'),
                'date'  => $key,
                'spent_kobo' => $running,
            ];
        }

        return $out;
    }

    protected function today(array $budget)
    {
        $today = end($budget);
        $spent = $today ? (int) $today['spent_kobo'] : 0;
        $daily = (int) request()->user()->daily_spend_budget_kobo;

        return [
            'spent_kobo'     => $spent,
            'budget_kobo'    => $daily,
            'remaining_kobo' => max(0, $daily - $spent),
            'over_budget'    => $daily > 0 && $spent > $daily,
        ];
    }

    protected function overview(array $budget, int $daily)
    {
        $last = end($budget);
        $totalSpent = $last ? (int) $last['spent_kobo'] : 0;
        $elapsed = count($budget);
        $allowance = $daily * $elapsed;

        return [
            'total_spent_kobo' => $totalSpent,
            'allowance_kobo'   => $allowance,
            'delta_kobo'       => $allowance - $totalSpent,
            'daily_budget_kobo'=> $daily,
        ];
    }

    protected function period(array $budget, int $daily)
    {
        $allowance = 0;
        return array_map(function ($row) use ($daily, &$allowance) {
            $allowance += $daily;
            return array_merge($row, ['allowance_kobo' => $allowance]);
        }, $budget);
    }
}
