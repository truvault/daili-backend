<?php

namespace App\Http\Middleware;

use App\Services\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTenantContext
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(
            app(TenantContext::class)->hasTenant(),
            403,
            'No active business. Create or select a business first.',
        );

        return $next($request);
    }
}
