<?php

namespace App\Providers;

use App\Services\CoachService;
use App\Services\OtpService;
use App\Services\Payment\Anchor\AnchorClient;
use App\Services\Payment\Anchor\AnchorOnboardingService;
use App\Services\Payment\Anchor\AnchorProvider;
use App\Services\Payment\FlutterwaveProvider;
use App\Services\Payment\PaymentManager;
use App\Services\Payment\PaystackProvider;
use App\Services\StreakService;
use App\Services\Tenancy\TenantContext;
use App\Services\WalletService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Payment providers — singletons
        $this->app->singleton(PaystackProvider::class);
        $this->app->singleton(FlutterwaveProvider::class);
        $this->app->singleton(AnchorClient::class, fn () => AnchorClient::fromConfig());
        $this->app->singleton(AnchorProvider::class);
        $this->app->singleton(AnchorOnboardingService::class);
        $this->app->singleton(PaymentManager::class);

        // Application services — singletons
        $this->app->singleton(WalletService::class);
        $this->app->singleton(StreakService::class);
        $this->app->singleton(CoachService::class);
        $this->app->singleton(OtpService::class);

        $this->app->scoped(TenantContext::class, fn () => new TenantContext);
    }

    public function boot(): void
    {
        $this->configureRateLimiting();
        $this->configureApiRoutes();
    }

    private function configureRateLimiting(): void
    {
        // General API: 60 requests/minute per user
        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });

        // Auth endpoints: 10 requests/minute per IP
        RateLimiter::for('auth', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        // OTP requests: 3 per hour per phone
        RateLimiter::for('otp', function (Request $request) {
            return Limit::perHour(3)->by($request->input('phone', $request->ip()));
        });

        // Webhook: no rate limit (handled by signature validation)
        RateLimiter::for('webhooks', function (Request $request) {
            return Limit::none();
        });
    }

    private function configureApiRoutes(): void
    {
        Route::middleware(['api', 'throttle:api'])
            ->prefix('api/v1')
            ->name('api.v1.')
            ->group(base_path('routes/api.php'));
    }
}
