<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\GoalController;
use App\Http\Controllers\Api\AutoSaveController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\CoachController;
use App\Http\Controllers\Api\WebhookController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ChangePasswordController;
use App\Http\Controllers\Api\BusinessController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\PushController;
use App\Http\Controllers\Api\BudgetController;
use App\Http\Controllers\Api\TwoFactorController;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| DAILI API Routes v1
|--------------------------------------------------------------------------
*/

// Public webhooks (no auth - validated by signature)
Route::prefix('webhooks')->name('webhooks.')->group(function () {
    Route::post('paystack',     [WebhookController::class, 'paystack'])->name('paystack');
    Route::post('flutterwave',  [WebhookController::class, 'flutterwave'])->name('flutterwave');
    Route::post('monnify',      [WebhookController::class, 'monnify'])->name('monnify');
});

// Auth (unauthenticated)
Route::prefix('auth')->name('auth.')->group(function () {
    Route::post('request-otp',  [AuthController::class, 'requestOtp'])->name('request-otp');
    Route::post('login',        [AuthController::class, 'login'])->name('login');
    Route::post('verify-otp',   [AuthController::class, 'verifyOtp'])->name('verify-otp');
    Route::post('register',     [AuthController::class, 'register'])->name('register');
    Route::post('google',       [AuthController::class, 'google'])->name('google');
    Route::post('2fa/verify-login', [TwoFactorController::class, 'verifyLogin'])->name('2fa.verify-login');
});

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {

    // Auth
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::post('auth/set-pin', [AuthController::class, 'setPin'])->name('auth.set-pin');

    // Two-factor authentication
    Route::get('auth/2fa/status',    [TwoFactorController::class, 'status'])->name('auth.2fa.status');
    Route::post('auth/2fa/setup',    [TwoFactorController::class, 'setup'])->name('auth.2fa.setup');
    Route::post('auth/2fa/enable',   [TwoFactorController::class, 'enable'])->name('auth.2fa.enable');
    Route::post('auth/2fa/disable',  [TwoFactorController::class, 'disable'])->name('auth.2fa.disable');

    // Dashboard (home screen - one round trip)
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Notifications
    Route::get('notifications', function (Illuminate\Http\Request $r) {
        $notifications = $r->user()
            ->notifications()
            ->orderByDesc('created_at')
            ->limit(20)
            ->get();
        return response()->json(['notifications' => $notifications]);
    })->name('notifications.index');

    Route::put('notifications/{id}/read', function (Illuminate\Http\Request $r, string $id) {
        $notification = $r->user()->notifications()->findOrFail($id);
        $notification->markAsRead();
        return response()->json(['message' => 'Marked as read']);
    })->name('notifications.read');

    Route::put('notifications/read-all', function (Illuminate\Http\Request $r) {
        $r->user()->notifications()->where('is_read', false)->update([
            'is_read' => true,
            'read_at' => now(),
        ]);
        return response()->json(['message' => 'All marked as read']);
    })->name('notifications.read-all');

    Route::get('notifications/unread-count', function (Illuminate\Http\Request $r) {
        $count = $r->user()->notifications()->where('is_read', false)->count();
        return response()->json(['count' => $count]);
    })->name('notifications.unread-count');

    // Push a notification to the authenticated user's registered device
    Route::post('notifications/send', [PushController::class, 'send'])->name('notifications.send');

    // Daily spending budget vs actual (cumulative)
    Route::get('budget',  [BudgetController::class, 'index'])->name('budget.index');
    Route::put('budget',  [BudgetController::class, 'update'])->name('budget.update');

    // Wallet
    Route::prefix('wallet')->name('wallet.')->group(function () {
        Route::get('/',         [WalletController::class, 'show'])->name('show');
        Route::get('banks',     [WalletController::class, 'banks'])->name('banks');
        Route::post('virtual-account/ensure', [WalletController::class, 'ensureVirtualAccount'])->name('virtual-account.ensure');
        Route::post('save',     [WalletController::class, 'save'])->name('save');
        Route::post('withdraw', [WalletController::class, 'withdraw'])->name('withdraw');
        Route::post('resolve',  [WalletController::class, 'resolve'])->name('resolve');
        Route::post('transfer', [WalletController::class, 'transfer'])->name('transfer');
        Route::post('fund',    [WalletController::class, 'fund'])->name('fund'); // TEST ONLY
    });

    // Goals
    Route::apiResource('goals', GoalController::class)->only(['index', 'store', 'show', 'destroy']);

    // Auto-save
    Route::prefix('auto-save')->name('auto-save.')->group(function () {
        Route::get('/',   [AutoSaveController::class, 'show'])->name('show');
        Route::put('/',  [AutoSaveController::class, 'update'])->name('update');
    });

    // Transactions
    Route::get('transactions', [TransactionController::class, 'index'])->name('transactions.index');

    // Streak
    Route::get('streak', function (Illuminate\Http\Request $r) {
        return response()->json(['streak' => $r->user()->streak]);
    })->name('streak');

    // AI Coach
    Route::get('coach/message', [CoachController::class, 'message'])->name('coach.message');

    // Business Health
    Route::prefix('business')->name('business.')->group(function () {
        Route::get('profile',      [BusinessController::class, 'profile'])->name('profile');
        Route::put('profile',      [BusinessController::class, 'saveProfile'])->name('profile.save');

        // Smart Ledger
        Route::get('ledger',       [BusinessController::class, 'ledgerIndex'])->name('ledger.index');
        Route::post('ledger',      [BusinessController::class, 'ledgerStore'])->name('ledger.store');
        Route::delete('ledger/{id}', [BusinessController::class, 'ledgerDestroy'])->name('ledger.destroy');

        // Inventory
        Route::get('inventory',                    [InventoryController::class, 'index'])->name('inventory.index');
        Route::post('inventory',                   [InventoryController::class, 'store'])->name('inventory.store');
        Route::put('inventory/{id}',               [InventoryController::class, 'update'])->name('inventory.update');
        Route::delete('inventory/{id}',            [InventoryController::class, 'destroy'])->name('inventory.destroy');
        Route::post('inventory/{id}/restock',      [InventoryController::class, 'restock'])->name('inventory.restock');
        Route::post('inventory/{id}/sell',         [InventoryController::class, 'sell'])->name('inventory.sell');
        Route::post('inventory/{id}/adjust',       [InventoryController::class, 'adjust'])->name('inventory.adjust');
        Route::get('inventory/{id}/lots',          [InventoryController::class, 'lots'])->name('inventory.lots');

        // Credit Book
        Route::get('credit',       [BusinessController::class, 'creditIndex'])->name('credit.index');
        Route::post('credit',      [BusinessController::class, 'creditStore'])->name('credit.store');
        Route::post('credit/{id}/payment', [BusinessController::class, 'creditPayment'])->name('credit.payment');
        Route::post('credit/{id}/remind',  [BusinessController::class, 'creditRemind'])->name('credit.remind');
        Route::delete('credit/{id}', [BusinessController::class, 'creditDestroy'])->name('credit.destroy');

        // Levy Shield
        Route::get('shield',       [BusinessController::class, 'shieldIndex'])->name('shield.index');
        Route::post('shield/receipt',  [BusinessController::class, 'receiptStore'])->name('shield.receipt');
        Route::post('shield/incident', [BusinessController::class, 'incidentStore'])->name('shield.incident');

        // Insights
        Route::get('insights',     [BusinessController::class, 'insights'])->name('insights');
        Route::get('report',       [BusinessController::class, 'report'])->name('report');
    });

    // User profile
    Route::get('profile', function (Illuminate\Http\Request $r) {
        return response()->json(['user' => $r->user()->load('virtualAccount')]);
    })->name('profile.show');

    Route::put('profile', function (Illuminate\Http\Request $r) {
        $r->validate([
            'full_name' => 'string|min:2',
            'email' => 'nullable|email',
            'preferred_language' => 'in:english,igbo,yoruba,hausa,pidgin',
            'fcm_token' => 'nullable|string'
        ]);
        $r->user()->update($r->only(['full_name', 'email', 'preferred_language', 'fcm_token']));
        return response()->json(['user' => $r->user()->fresh()]);
    })->name('profile.update');

    // Avatar upload (multipart) — stored under web-published /uploads/avatars
    Route::post('profile/avatar', function (Illuminate\Http\Request $r) {
        $r->validate([
            'avatar' => 'required|image|mimes:jpeg,png,webp|max:2048',
        ]);

        $user = $r->user();
        $file = $r->file('avatar');
        $dir = public_path('uploads/avatars');
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        // Clean up the previous avatar if it lives in our uploads folder.
        if ($user->avatar_url) {
            $prevPath = public_path(str_replace(asset(''), '', parse_url($user->avatar_url, PHP_URL_PATH) ?? ''));
            if (is_file($prevPath) && str_contains($prevPath, DIRECTORY_SEPARATOR.'uploads'.DIRECTORY_SEPARATOR.'avatars'.DIRECTORY_SEPARATOR)) {
                @unlink($prevPath);
            }
        }

        $name = $user->id.'_'.time().'.'.$file->getClientOriginalExtension();
        $file->move($dir, $name);

        $user->update(['avatar_url' => asset('uploads/avatars/'.$name)]);
        return response()->json(['user' => $user->fresh()]);
    })->name('profile.avatar');

    // KYC Verification - BVN validated via Monnify
    Route::put('profile/kyc', function (Illuminate\Http\Request $r) {
        $r->validate([
            'bvn' => 'required|digits:11',
            'account_number' => 'nullable|digits:10',
            'bank_code' => 'nullable|string|max:10',
        ]);

        $user = $r->user();
        $manager = app(\App\Services\Payment\PaymentManager::class);

        try {
            $driver = $manager->driver();
            if (!method_exists($driver, 'verifyBvn')) {
                throw new \RuntimeException('Driver does not support BVN verification');
            }

            $result = $driver->verifyBvn(
                $r->bvn,
                $r->input('account_number', ''),
                $r->input('bank_code', '')
            );

            $user->bvn = $r->bvn;
            if ($r->filled('account_number')) {
                $user->updated_at = now();
            }

            if ($result && $result['match'] === true) {
                $user->kyc_status = 'verified';
                $user->save();
                return response()->json([
                    'user' => $user->fresh(),
                    'message' => 'Identity verified successfully.',
                    'matched' => true,
                ]);
            }

            $user->kyc_status = 'rejected';
            $user->save();
            return response()->json([
                'user' => $user->fresh(),
                'message' => 'BVN did not match the provided account details.',
                'matched' => false,
            ], 422);
        } catch (\Throwable $e) {
            // Monnify BVN endpoint is live-only; fall back to pending in sandbox.
            $user->bvn = $r->bvn;
            $user->kyc_status = 'pending';
            $user->save();
            return response()->json([
                'user' => $user->fresh(),
                'message' => 'Verification could not be completed right now. Your documents have been submitted for review.',
                'matched' => null,
            ]);
        }
    })->name('profile.kyc');

    Route::put('profile/pin', function (Illuminate\Http\Request $r) {
        $r->validate([
            'current_pin' => 'required|string|size:6',
            'pin' => 'required|string|size:6|confirmed'
        ]);
        if (!$r->user()->verifyPin($r->current_pin)) {
            return response()->json(['message' => 'Current PIN is incorrect.'], 422);
        }
        $r->user()->update(['pin_hash' => Hash::make($r->pin)]);
        return response()->json(['message' => 'PIN updated.']);
    })->name('profile.pin');

    // Temp lock settings
    Route::put('profile/temp-lock', function (Illuminate\Http\Request $r) {
        $r->validate(['temp_lock_minutes' => 'required|integer|min:0|max:60']);
        $r->user()->update([
            'temp_lock_minutes' => $r->temp_lock_minutes,
            'last_activity_at' => now(),
        ]);
        return response()->json([
            'message' => 'Temp lock updated.',
            'temp_lock_minutes' => $r->temp_lock_minutes
        ]);
    })->name('profile.temp-lock');

    // Verify PIN (for temp lock unlock)
    Route::post('profile/verify-pin', function (Illuminate\Http\Request $r) {
        $r->validate(['pin' => 'required|string|size:6']);
        $valid = $r->user()->verifyPin($r->pin);
        return response()->json(['valid' => $valid]);
    })->name('profile.verify-pin');

    // Update last activity (called on app interaction)
    Route::post('profile/activity', function (Illuminate\Http\Request $r) {
        $user = $r->user();
        if ($user->temp_lock_minutes > 0) {
            $user->update(['last_activity_at' => now()]);
        }
        return response()->json(['ok' => true]);
    })->name('profile.activity');

    // Bank accounts
    Route::prefix('profile/bank-accounts')->group(function () {
        Route::get('/', function (Illuminate\Http\Request $r) {
            return response()->json([
                'accounts' => $r->user()->bankAccounts()->orderByDesc('is_default')->get()
            ]);
        })->name('profile.bank-accounts.index');

        Route::post('/', function (Illuminate\Http\Request $r) {
            if ($r->user()->kyc_status !== 'verified') {
                return response()->json(['message' => 'KYC verification is required to add a bank account.', 'kyc_required' => true], 403);
            }
            $r->validate([
                'bank_name' => 'required|string|max:100',
                'bank_code' => 'nullable|string|max:10',
                'account_number' => 'required|string|size:10',
                'account_name' => 'required|string|max:100',
            ]);

            $account = $r->user()->bankAccounts()->create([
                'bank_name' => $r->bank_name,
                'bank_code' => $r->bank_code,
                'account_number' => $r->account_number,
                'account_name' => $r->account_name,
                'is_default' => $r->user()->bankAccounts()->count() === 0,
            ]);

            return response()->json(['account' => $account], 201);
        })->name('profile.bank-accounts.store');

        Route::put('{id}/default', function (Illuminate\Http\Request $r, string $id) {
            $account = $r->user()->bankAccounts()->findOrFail($id);
            $r->user()->bankAccounts()->update(['is_default' => false]);
            $account->update(['is_default' => true]);
            return response()->json(['message' => 'Default account updated.']);
        })->name('profile.bank-accounts.default');

        Route::delete('{id}', function (Illuminate\Http\Request $r, string $id) {
            $account = $r->user()->bankAccounts()->findOrFail($id);
            $account->delete();
            return response()->json(['message' => 'Account deleted.']);
        })->name('profile.bank-accounts.destroy');
    });

    // Notifications preferences
    Route::prefix('profile/notifications')->group(function () {
        Route::get('/', function (Illuminate\Http\Request $r) {
            return response()->json([
                'preferences' => $r->user()->notificationPreferences ?? [
                    'push' => true,
                    'email' => true,
                    'savings' => true,
                    'transactions' => true,
                    'goals' => true,
                    'promotions' => false,
                ]
            ]);
        })->name('profile.notifications.index');

        Route::put('/', function (Illuminate\Http\Request $r) {
            $r->validate([
                'preferences' => 'required|array',
                'preferences.push' => 'boolean',
                'preferences.email' => 'boolean',
                'preferences.savings' => 'boolean',
                'preferences.transactions' => 'boolean',
                'preferences.goals' => 'boolean',
                'preferences.promotions' => 'boolean',
            ]);

            $r->user()->update(['notification_preferences' => $r->preferences]);
            return response()->json(['message' => 'Preferences updated.']);
        })->name('profile.notifications.update');
    });
});