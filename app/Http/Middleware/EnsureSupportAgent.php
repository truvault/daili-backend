<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSupportAgent
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->is_support_agent) {
            abort(403, 'Support agent access is required.');
        }

        return $next($request);
    }
}
