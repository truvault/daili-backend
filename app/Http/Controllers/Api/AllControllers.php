<?php
// ============================================================
// app/Http/Controllers/Api/AuthController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\{User, Wallet, Streak};
use App\Services\{OtpService, WalletService};
use App\Services\Payment\PaymentManager;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\{DB, Hash};

class AuthController extends Controller
{
    public function __construct(
        private readonly OtpService     $otpService,
        private readonly WalletService  $walletService,
        private readonly PaymentManager $paymentManager,
    ) {}

    /** POST /api/v1/auth/request-otp */
    public function requestOtp(Request $request): JsonResponse
    {
        $request->validate(['phone' => 'required|string|min:11|max:15']);

        $purpose = User::where('phone', $request->phone)->exists() ? 'login' : 'registration';
        $this->otpService->generate($request->phone, $purpose);

        return response()->json(['message' => 'OTP sent to your phone.', 'purpose' => $purpose]);
    }

    /** POST /api/v1/auth/verify-otp */
    public function verifyOtp(Request $request): JsonResponse
    {
        $request->validate([
            'phone'   => 'required|string',
            'code'    => 'required|string|size:6',
            'purpose' => 'required|in:registration,login',
        ]);

        if (!$this->otpService->verify($request->phone, $request->code, $request->purpose)) {
            return response()->json(['message' => 'Invalid or expired OTP.'], 422);
        }

        if ($request->purpose === 'login') {
            $user = User::where('phone', $request->phone)->firstOrFail();
            $user->update(['phone_verified_at' => now()]);
            $token = $user->createToken('mobile')->plainTextToken;
            return response()->json(['token' => $token, 'user' => $user->load('wallet', 'streak')]);
        }

        // Registration — return a temp session token (PIN setup next)
        $tempToken = encrypt(['phone' => $request->phone, 'expires' => now()->addMinutes(10)->timestamp]);
        return response()->json(['temp_token' => $tempToken]);
    }

    /** POST /api/v1/auth/register */
    public function register(Request $request): JsonResponse
    {
        $request->validate([
            'temp_token'         => 'required|string',
            'full_name'          => 'required|string|min:2|max:100',
            'pin'                => 'required|string|size:6|confirmed',
            'preferred_language' => 'in:en,pidgin',
        ]);

        $payload = decrypt($request->temp_token);
        if ($payload['expires'] < now()->timestamp) {
            return response()->json(['message' => 'Session expired. Please start again.'], 422);
        }

        $phone = $payload['phone'];

        if (User::where('phone', $phone)->exists()) {
            return response()->json(['message' => 'Account already exists.'], 409);
        }

        $user = DB::transaction(function () use ($phone, $request) {
            $user = User::create([
                'full_name'          => $request->full_name,
                'phone'              => $phone,
                'pin_hash'           => Hash::make($request->pin),
                'preferred_language' => $request->input('preferred_language', 'pidgin'),
                'phone_verified_at'  => now(),
            ]);

            // Create wallet
            $this->walletService->getOrCreate($user);

            // Create streak record
            Streak::create(['user_id' => $user->id]);

            // Create virtual account via payment provider
            try {
                $vaData = $this->paymentManager->driver()->createVirtualAccount([
                    'full_name' => $user->full_name,
                    'phone'     => $user->phone,
                    'email'     => $user->email,
                ]);

                \App\Models\VirtualAccount::create([
                    'user_id'  => $user->id,
                    'provider' => config('services.payment_provider'),
                    ...$vaData,
                    'account_name' => $user->full_name,
                ]);
            } catch (\Exception $e) {
                \Log::error("Virtual account creation failed for user {$user->id}: " . $e->getMessage());
            }

            return $user;
        });

        $token = $user->createToken('mobile')->plainTextToken;
        return response()->json([
            'token' => $token,
            'user'  => $user->load('wallet', 'virtualAccount', 'streak'),
        ], 201);
    }

    /** POST /api/v1/auth/logout */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Logged out.']);
    }
}

// ============================================================
// app/Http/Controllers/Api/WalletController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\WalletService;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\Hash;

class WalletController extends Controller
{
    public function __construct(private readonly WalletService $walletService) {}

    /** GET /api/v1/wallet */
    public function show(Request $request): JsonResponse
    {
        $user   = $request->user();
        $wallet = $this->walletService->getOrCreate($user);

        return response()->json([
            'wallet' => [
                'total_balance'     => $wallet->total_balance,
                'saved_amount'      => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'virtual_account' => $user->virtualAccount,
        ]);
    }

    /** POST /api/v1/wallet/save */
    public function save(Request $request): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:100',
            'goal_id' => 'nullable|uuid|exists:savings_goals,id',
        ]);

        $amountKobo = (int)($request->amount * 100);
        $tx = $this->walletService->manualSave($request->user(), $amountKobo, $request->goal_id);

        $wallet = $this->walletService->getOrCreate($request->user());
        $streak = $request->user()->streak()->first();

        return response()->json([
            'transaction' => $tx,
            'wallet'      => [
                'total_balance'     => $wallet->total_balance,
                'saved_amount'      => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'streak' => $streak,
        ], 201);
    }

    /** POST /api/v1/wallet/withdraw */
    public function withdraw(Request $request): JsonResponse
    {
        $request->validate([
            'amount'         => 'required|numeric|min:100',
            'pin'            => 'required|string|size:6',
            'account_number' => 'required|string',
            'bank_code'      => 'required|string',
            'account_name'   => 'required|string',
        ]);

        $user = $request->user();

        if (!$user->verifyPin($request->pin)) {
            return response()->json(['message' => 'Incorrect PIN.'], 422);
        }

        $amountKobo = (int)($request->amount * 100);
        $tx = $this->walletService->initiateWithdrawal($user, $amountKobo, [
            'account_number' => $request->account_number,
            'bank_code'      => $request->bank_code,
            'account_name'   => $request->account_name,
        ]);

        return response()->json(['transaction' => $tx, 'message' => 'Withdrawal initiated.'], 201);
    }
}

// ============================================================
// app/Http/Controllers/Api/GoalController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavingsGoal;
use Illuminate\Http\{JsonResponse, Request};

class GoalController extends Controller
{
    /** GET /api/v1/goals */
    public function index(Request $request): JsonResponse
    {
        $goals = $request->user()->savingsGoals()
            ->whereIn('status', ['active', 'paused'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn($g) => $this->format($g));

        return response()->json(['goals' => $goals]);
    }

    /** POST /api/v1/goals */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'name'          => 'required|string|max:60',
            'target_amount' => 'required|numeric|min:500',
            'deadline'      => 'nullable|date|after:today',
        ]);

        $goal = SavingsGoal::create([
            'user_id'            => $request->user()->id,
            'name'               => $request->name,
            'target_amount_kobo' => (int)($request->target_amount * 100),
            'deadline'           => $request->deadline,
        ]);

        return response()->json(['goal' => $this->format($goal)], 201);
    }

    /** GET /api/v1/goals/{id} */
    public function show(Request $request, string $id): JsonResponse
    {
        $goal = SavingsGoal::where('id', $id)->where('user_id', $request->user()->id)->firstOrFail();
        return response()->json(['goal' => $this->format($goal)]);
    }

    /** DELETE /api/v1/goals/{id} */
    public function destroy(Request $request, string $id): JsonResponse
    {
        SavingsGoal::where('id', $id)->where('user_id', $request->user()->id)->firstOrFail()->delete();
        return response()->json(['message' => 'Goal deleted.']);
    }

    private function format(SavingsGoal $g): array
    {
        $remaining = $g->remaining_kobo / 100;
        $dailyNeeded = null;

        if ($g->deadline) {
            $daysLeft = now()->diffInDays($g->deadline, false);
            $dailyNeeded = $daysLeft > 0 ? round($remaining / $daysLeft) : null;
        }

        return [
            'id'                  => $g->id,
            'name'                => $g->name,
            'target_amount'       => $g->target_amount_kobo / 100,
            'saved_amount'        => $g->saved_amount_kobo / 100,
            'remaining'           => $remaining,
            'progress_percentage' => $g->progress_percentage,
            'deadline'            => $g->deadline?->toDateString(),
            'daily_needed'        => $dailyNeeded,
            'status'              => $g->status,
            'completed_at'        => $g->completed_at,
        ];
    }
}

// ============================================================
// app/Http/Controllers/Api/AutoSaveController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AutoSaveConfig;
use Illuminate\Http\{JsonResponse, Request};

class AutoSaveController extends Controller
{
    /** GET /api/v1/auto-save */
    public function show(Request $request): JsonResponse
    {
        $config = $request->user()->autoSaveConfig;
        return response()->json(['config' => $config]);
    }

    /** PUT /api/v1/auto-save */
    public function update(Request $request): JsonResponse
    {
        $request->validate([
            'daily_amount' => 'required|numeric|min:100',
            'is_active'    => 'boolean',
            'goal_id'      => 'nullable|uuid|exists:savings_goals,id',
        ]);

        $config = AutoSaveConfig::updateOrCreate(
            ['user_id' => $request->user()->id],
            [
                'daily_amount_kobo' => (int)($request->daily_amount * 100),
                'is_active'         => $request->input('is_active', true),
                'goal_id'           => $request->goal_id,
                'next_run_at'       => now()->addDay()->setHour(7)->setMinute(0)->setSecond(0),
            ]
        );

        return response()->json(['config' => $config]);
    }
}

// ============================================================
// app/Http/Controllers/Api/TransactionController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\{JsonResponse, Request};

class TransactionController extends Controller
{
    /** GET /api/v1/transactions */
    public function index(Request $request): JsonResponse
    {
        $request->validate(['type' => 'nullable|in:deposit,withdrawal,save,unsave,auto_save']);

        $query = $request->user()->transactions();

        if ($request->type) {
            $query->where('type', $request->type);
        }

        $transactions = $query->paginate(20);

        return response()->json([
            'transactions' => $transactions->items(),
            'pagination'   => [
                'current_page' => $transactions->currentPage(),
                'last_page'    => $transactions->lastPage(),
                'total'        => $transactions->total(),
            ],
        ]);
    }
}

// ============================================================
// app/Http/Controllers/Api/CoachController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CoachService;
use Illuminate\Http\{JsonResponse, Request};

class CoachController extends Controller
{
    public function __construct(private readonly CoachService $coachService) {}

    /** GET /api/v1/coach/message?trigger=post_save */
    public function message(Request $request): JsonResponse
    {
        $trigger = $request->input('trigger', 'default');
        $message = $this->coachService->getMessage($request->user(), $trigger);

        return response()->json(['message' => $message]);
    }
}

// ============================================================
// app/Http/Controllers/Api/WebhookController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\{Transaction, User, VirtualAccount};
use App\Services\WalletService;
use App\Services\Payment\PaymentManager;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\Log;

class WebhookController extends Controller
{
    public function __construct(
        private readonly WalletService  $walletService,
        private readonly PaymentManager $paymentManager,
    ) {}

    /** POST /api/v1/webhooks/paystack */
    public function paystack(Request $request): JsonResponse
    {
        return $this->handle($request, 'paystack', $request->header('x-paystack-signature'));
    }

    /** POST /api/v1/webhooks/flutterwave */
    public function flutterwave(Request $request): JsonResponse
    {
        return $this->handle($request, 'flutterwave', $request->header('verif-hash'));
    }

    private function handle(Request $request, string $provider, ?string $sig): JsonResponse
    {
        $rawPayload = $request->getContent();

        // Validate signature
        if (!$this->paymentManager->driver($provider)->validateWebhookSignature($rawPayload, $sig ?? '')) {
            Log::warning("Invalid {$provider} webhook signature");
            return response()->json(['message' => 'Invalid signature.'], 401);
        }

        $payload = $request->all();
        $event   = $payload['event'] ?? $payload['data']['event'] ?? '';

        if (str_contains($event, 'charge.success') || str_contains($event, 'transfer.success')) {
            $this->processEvent($payload, $provider, $event);
        }

        return response()->json(['message' => 'ok']);
    }

    private function processEvent(array $payload, string $provider, string $event): void
    {
        $parsed = $this->paymentManager->driver($provider)->parseDepositWebhook($payload);

        if ($parsed['status'] !== 'success') return;

        // Idempotency check
        if (Transaction::where('provider_reference', $parsed['reference'])->exists()) {
            Log::info("Duplicate webhook ignored: {$parsed['reference']}");
            return;
        }

        if (str_contains($event, 'charge')) {
            // Deposit — find user by virtual account number
            $va = VirtualAccount::where('account_number', $parsed['account_number'])->first();
            if (!$va) { Log::error("No VA found for account {$parsed['account_number']}"); return; }

            $this->walletService->processDeposit($va->user, $parsed['amount_kobo'], $parsed['reference'], $provider);
        } elseif (str_contains($event, 'transfer')) {
            // Withdrawal confirmation
            $tx = Transaction::where('provider_reference', $parsed['reference'])
                ->where('type', 'withdrawal')
                ->where('status', 'pending')
                ->first();

            if ($tx) $this->walletService->confirmWithdrawal($tx);
        }
    }
}

// ============================================================
// app/Http/Controllers/Api/DashboardController.php
// ============================================================
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\WalletService;
use Illuminate\Http\{JsonResponse, Request};

class DashboardController extends Controller
{
    public function __construct(private readonly WalletService $walletService) {}

    /** GET /api/v1/dashboard — single endpoint for home screen */
    public function index(Request $request): JsonResponse
    {
        $user   = $request->user()->load(['wallet', 'streak', 'autoSaveConfig', 'virtualAccount']);
        $wallet = $this->walletService->getOrCreate($user);

        $goals = $user->savingsGoals()
            ->where('status', 'active')
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn($g) => [
                'id'                  => $g->id,
                'name'                => $g->name,
                'progress_percentage' => $g->progress_percentage,
                'saved_amount'        => $g->saved_amount_kobo / 100,
                'target_amount'       => $g->target_amount_kobo / 100,
            ]);

        $recentTx = $user->transactions()->limit(5)->get();

        return response()->json([
            'user'    => ['full_name' => $user->full_name, 'preferred_language' => $user->preferred_language],
            'wallet'  => [
                'total_balance'     => $wallet->total_balance,
                'saved_amount'      => $wallet->saved_amount,
                'available_balance' => $wallet->available_balance,
            ],
            'streak'         => $user->streak,
            'goals'          => $goals,
            'recent_transactions' => $recentTx,
            'auto_save'      => $user->autoSaveConfig,
            'virtual_account'=> $user->virtualAccount,
        ]);
    }
}
