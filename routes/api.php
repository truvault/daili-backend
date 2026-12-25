<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AutoSaveController;
use App\Http\Controllers\Api\BudgetController;
use App\Http\Controllers\Api\BusinessContextController;
use App\Http\Controllers\Api\BusinessController;
use App\Http\Controllers\Api\BusinessInvitationController;
use App\Http\Controllers\Api\BusinessLocationController;
use App\Http\Controllers\Api\BusinessMembershipController;
use App\Http\Controllers\Api\CoachController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\GoalController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\KycController;
use App\Http\Controllers\Api\PushController;
use App\Http\Controllers\Api\SupportAgentController;
use App\Http\Controllers\Api\SupportAttachmentController;
use App\Http\Controllers\Api\SupportController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\VtuController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\WebhookController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| DAILI API Routes v1
|--------------------------------------------------------------------------
*/

// Public webhooks (no auth - validated by signature)
Route::prefix('webhooks')->name('webhooks.')->group(function () {
    Route::post('anchor', [WebhookController::class, 'anchor'])->name('anchor');
});

// Auth (unauthenticated)
Route::prefix('auth')->name('auth.')->group(function () {
    Route::post('request-otp', [AuthController::class, 'requestOtp'])->name('request-otp');
    Route::post('login', [AuthController::class, 'login'])->name('login');
    Route::post('verify-otp', [AuthController::class, 'verifyOtp'])->name('verify-otp');
    Route::post('register', [AuthController::class, 'register'])->name('register');
    Route::post('google', [AuthController::class, 'google'])->name('google');
    Route::post('2fa/verify-login', [TwoFactorController::class, 'verifyLogin'])->name('2fa.verify-login');
});

// Authenticated routes
Route::middleware(['auth:sanctum', 'tenant.resolve'])->group(function () {

    // Auth
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::post('auth/set-pin', [AuthController::class, 'setPin'])->name('auth.set-pin');

    // Support
    Route::prefix('support')->name('support.')->group(function () {
        Route::get('tickets', [SupportController::class, 'index'])->name('tickets.index');
        Route::post('tickets', [SupportController::class, 'store'])->name('tickets.store');
        Route::get('tickets/{id}', [SupportController::class, 'show'])->name('tickets.show');
        Route::post('tickets/{id}/reply', [SupportController::class, 'reply'])->name('tickets.reply');
        Route::post('tickets/{id}/close', [SupportController::class, 'close'])->name('tickets.close');
        Route::get('attachments/{id}', [SupportAttachmentController::class, 'download'])->name('attachments.download');

        Route::prefix('agent')->name('agent.')->middleware('support.agent')->group(function () {
            Route::get('tickets', [SupportAgentController::class, 'index'])->name('tickets.index');
            Route::get('tickets/{id}', [SupportAgentController::class, 'show'])->name('tickets.show');
            Route::post('tickets/{id}/reply', [SupportAgentController::class, 'reply'])->name('tickets.reply');
            Route::put('tickets/{id}', [SupportAgentController::class, 'update'])->name('tickets.update');
        });
    });

    // Tenant context switching
    Route::get('auth/context', [BusinessContextController::class, 'show'])->name('auth.context');
    Route::post('auth/context/switch', [BusinessContextController::class, 'switch'])->name('auth.context.switch');
    Route::get('business/invitations/pending', [BusinessInvitationController::class, 'pending'])->name('business.invitations.pending');
    Route::post('business/invitations/accept', [BusinessInvitationController::class, 'accept'])->name('business.invitations.accept');

    // Two-factor authentication
    Route::get('auth/2fa/status', [TwoFactorController::class, 'status'])->name('auth.2fa.status');
    Route::post('auth/2fa/setup', [TwoFactorController::class, 'setup'])->name('auth.2fa.setup');
    Route::post('auth/2fa/enable', [TwoFactorController::class, 'enable'])->name('auth.2fa.enable');
    Route::post('auth/2fa/disable', [TwoFactorController::class, 'disable'])->name('auth.2fa.disable');

    // Dashboard (home screen - one round trip)
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('activity/recent', [DashboardController::class, 'recentActivity'])->name('activity.recent');

    // Notifications
    Route::get('notifications', function (Request $r) {
        $notifications = $r->user()
            ->notifications()
            ->orderByDesc('created_at')
            ->limit(20)
            ->get();

        return response()->json(['notifications' => $notifications]);
    })->name('notifications.index');

    Route::put('notifications/{id}/read', function (Request $r, string $id) {
        $notification = $r->user()->notifications()->findOrFail($id);
        $notification->markAsRead();

        return response()->json(['message' => 'Marked as read']);
    })->name('notifications.read');

    Route::put('notifications/read-all', function (Request $r) {
        $r->user()->notifications()->where('is_read', false)->update([
            'is_read' => true,
            'read_at' => now(),
        ]);

        return response()->json(['message' => 'All marked as read']);
    })->name('notifications.read-all');

    Route::get('notifications/unread-count', function (Request $r) {
        $count = $r->user()->notifications()->where('is_read', false)->count();

        return response()->json(['count' => $count]);
    })->name('notifications.unread-count');

    // Push a notification to the authenticated user's registered device
    Route::post('notifications/send', [PushController::class, 'send'])->name('notifications.send');

    // Daily spending budget vs actual (cumulative)
    Route::get('budget', [BudgetController::class, 'index'])->name('budget.index');
    Route::put('budget', [BudgetController::class, 'update'])->name('budget.update');

    // Wallet
    Route::prefix('wallet')->name('wallet.')->group(function () {
        Route::get('/', [WalletController::class, 'show'])->name('show');
        Route::get('banks', [WalletController::class, 'banks'])->name('banks');
        Route::post('virtual-account/ensure', [WalletController::class, 'ensureVirtualAccount'])->name('virtual-account.ensure');
        Route::post('save', [WalletController::class, 'save'])->name('save');
        Route::post('withdraw', [WalletController::class, 'withdraw'])->name('withdraw');
        Route::post('send', [WalletController::class, 'send'])->name('send');
        Route::post('resolve', [WalletController::class, 'resolve'])->name('resolve');
        Route::post('resolve-user', [WalletController::class, 'resolveUser'])->name('resolve-user');
        Route::post('transfer', [WalletController::class, 'transfer'])->name('transfer');
    });

    // VTU (airtime & data via Anchor bill payments)
    Route::prefix('vtu')->name('vtu.')->group(function () {
        Route::get('billers', [VtuController::class, 'billers'])->name('billers');
        Route::get('billers/{billerId}/products', [VtuController::class, 'products'])->name('products');
        Route::get('transactions', [VtuController::class, 'index'])->name('transactions');
        Route::post('validate-customer', [VtuController::class, 'validateCustomer'])->name('validate-customer');
        Route::post('purchase', [VtuController::class, 'purchase'])->name('purchase');
    });

    // Goals
    Route::apiResource('goals', GoalController::class)->only(['index', 'store', 'show', 'destroy']);

    // Auto-save
    Route::prefix('auto-save')->name('auto-save.')->group(function () {
        Route::get('/', [AutoSaveController::class, 'show'])->name('show');
        Route::put('/', [AutoSaveController::class, 'update'])->name('update');
    });

    // Transactions
    Route::get('transactions', [TransactionController::class, 'index'])->name('transactions.index');

    // Streak
    Route::get('streak', function (Request $r) {
        return response()->json(['streak' => $r->user()->streak]);
    })->name('streak');

    // AI Coach
    Route::get('coach/message', [CoachController::class, 'message'])->name('coach.message');

    // Business Health
    Route::prefix('business')->name('business.')->middleware('tenant')->group(function () {
        Route::get('profile', [BusinessController::class, 'profile'])->name('profile');
        Route::put('profile', [BusinessController::class, 'saveProfile'])->name('profile.save');

        // Locations & team
        Route::get('locations', [BusinessLocationController::class, 'index'])->name('locations.index');
        Route::post('locations', [BusinessLocationController::class, 'store'])->name('locations.store');
        Route::put('locations/{id}', [BusinessLocationController::class, 'update'])->name('locations.update');
        Route::delete('locations/{id}', [BusinessLocationController::class, 'destroy'])->name('locations.destroy');

        Route::get('members', [BusinessMembershipController::class, 'index'])->name('members.index');
        Route::post('members', [BusinessMembershipController::class, 'store'])->name('members.store');
        Route::put('members/{id}', [BusinessMembershipController::class, 'update'])->name('members.update');
        Route::delete('members/{id}', [BusinessMembershipController::class, 'destroy'])->name('members.destroy');

        Route::get('audit', [AuditLogController::class, 'index'])->name('audit.index');

        // Smart Ledger
        Route::get('ledger', [BusinessController::class, 'ledgerIndex'])->name('ledger.index');
        Route::post('ledger', [BusinessController::class, 'ledgerStore'])->name('ledger.store');
        Route::delete('ledger/{id}', [BusinessController::class, 'ledgerDestroy'])->name('ledger.destroy');

        // Inventory
        Route::get('inventory', [InventoryController::class, 'index'])->name('inventory.index');
        Route::post('inventory', [InventoryController::class, 'store'])->name('inventory.store');
        Route::put('inventory/{id}', [InventoryController::class, 'update'])->name('inventory.update');
        Route::delete('inventory/{id}', [InventoryController::class, 'destroy'])->name('inventory.destroy');
        Route::post('inventory/{id}/restock', [InventoryController::class, 'restock'])->name('inventory.restock');
        Route::post('inventory/{id}/sell', [InventoryController::class, 'sell'])->name('inventory.sell');
        Route::post('inventory/{id}/adjust', [InventoryController::class, 'adjust'])->name('inventory.adjust');
        Route::get('inventory/{id}/lots', [InventoryController::class, 'lots'])->name('inventory.lots');

        // Credit Book
        Route::get('credit', [BusinessController::class, 'creditIndex'])->name('credit.index');
        Route::post('credit', [BusinessController::class, 'creditStore'])->name('credit.store');
        Route::post('credit/{id}/payment', [BusinessController::class, 'creditPayment'])->name('credit.payment');
        Route::post('credit/{id}/remind', [BusinessController::class, 'creditRemind'])->name('credit.remind');
        Route::delete('credit/{id}', [BusinessController::class, 'creditDestroy'])->name('credit.destroy');

        // Levy Shield
        Route::get('shield', [BusinessController::class, 'shieldIndex'])->name('shield.index');
        Route::post('shield/receipt', [BusinessController::class, 'receiptStore'])->name('shield.receipt');
        Route::post('shield/incident', [BusinessController::class, 'incidentStore'])->name('shield.incident');

        // Insights
        Route::get('insights', [BusinessController::class, 'insights'])->name('insights');
        Route::get('report', [BusinessController::class, 'report'])->name('report');
        Route::get('reports/consolidated', [BusinessController::class, 'consolidatedReport'])->name('reports.consolidated');
    });

    // User profile
    Route::get('profile', function (Request $r) {
        return response()->json(['user' => $r->user()->load('virtualAccount')]);
    })->name('profile.show');

    Route::put('profile', function (Request $r) {
        $r->validate([
            'full_name' => 'string|min:2',
            'email' => 'nullable|email',
            'preferred_language' => 'in:english,igbo,yoruba,hausa,pidgin',
            'fcm_token' => 'nullable|string',
        ]);
        $r->user()->update($r->only(['full_name', 'email', 'preferred_language', 'fcm_token']));

        return response()->json(['user' => $r->user()->fresh()]);
    })->name('profile.update');

    // Avatar upload (multipart) — stored under web-published /uploads/avatars
    Route::post('profile/avatar', function (Request $r) {
        $r->validate([
            'avatar' => 'required|image|mimes:jpeg,png,webp|max:2048',
        ]);

        $user = $r->user();
        $file = $r->file('avatar');
        $dir = public_path('uploads/avatars');
        if (! is_dir($dir)) {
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

    // KYC verification and identity status
    Route::get('profile/kyc', [KycController::class, 'show'])->name('profile.kyc.show');
    Route::put('profile/kyc', [KycController::class, 'submit'])->name('profile.kyc');
    Route::post('profile/kyc/sync', [KycController::class, 'sync'])->name('profile.kyc.sync');

    Route::put('profile/pin', function (Request $r) {
        $r->validate([
            'current_pin' => 'required|string|size:6',
            'pin' => 'required|string|size:6|confirmed',
        ]);
        if (! $r->user()->verifyPin($r->current_pin)) {
            return response()->json(['message' => 'Current PIN is incorrect.'], 422);
        }
        $r->user()->update(['pin_hash' => Hash::make($r->pin)]);

        return response()->json(['message' => 'PIN updated.']);
    })->name('profile.pin');

    // Temp lock settings
    Route::put('profile/temp-lock', function (Request $r) {
        $r->validate(['temp_lock_minutes' => 'required|integer|min:0|max:60']);
        $r->user()->update([
            'temp_lock_minutes' => $r->temp_lock_minutes,
            'last_activity_at' => now(),
        ]);

        return response()->json([
            'message' => 'Temp lock updated.',
            'temp_lock_minutes' => $r->temp_lock_minutes,
        ]);
    })->name('profile.temp-lock');

    // Verify PIN (for temp lock unlock)
    Route::post('profile/verify-pin', function (Request $r) {
        $r->validate(['pin' => 'required|string|size:6']);
        $valid = $r->user()->verifyPin($r->pin);

        return response()->json(['valid' => $valid]);
    })->name('profile.verify-pin');

    // Update last activity (called on app interaction)
    Route::post('profile/activity', function (Request $r) {
        $user = $r->user();
        if ($user->temp_lock_minutes > 0) {
            $user->update(['last_activity_at' => now()]);
        }

        return response()->json(['ok' => true]);
    })->name('profile.activity');

    // Bank accounts
    Route::prefix('profile/bank-accounts')->group(function () {
        Route::get('/', function (Request $r) {
            return response()->json([
                'accounts' => $r->user()->bankAccounts()->orderByDesc('is_default')->get(),
            ]);
        })->name('profile.bank-accounts.index');

        Route::post('/', function (Request $r) {
            if (config('kyc.enforce') && $r->user()->kyc_status !== 'verified') {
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

        Route::put('{id}/default', function (Request $r, string $id) {
            $account = $r->user()->bankAccounts()->findOrFail($id);
            $r->user()->bankAccounts()->update(['is_default' => false]);
            $account->update(['is_default' => true]);

            return response()->json(['message' => 'Default account updated.']);
        })->name('profile.bank-accounts.default');

        Route::delete('{id}', function (Request $r, string $id) {
            $account = $r->user()->bankAccounts()->findOrFail($id);
            $account->delete();

            return response()->json(['message' => 'Account deleted.']);
        })->name('profile.bank-accounts.destroy');
    });

    // Notifications preferences
    Route::prefix('profile/notifications')->group(function () {
        Route::get('/', function (Request $r) {
            return response()->json([
                'preferences' => $r->user()->notificationPreferences ?? [
                    'push' => true,
                    'email' => true,
                    'savings' => true,
                    'transactions' => true,
                    'goals' => true,
                    'promotions' => false,
                ],
            ]);
        })->name('profile.notifications.index');

        Route::put('/', function (Request $r) {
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
