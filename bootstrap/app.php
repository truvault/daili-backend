<?php

use App\Http\Middleware\EnsurePermission;
use App\Http\Middleware\EnsureSupportAgent;
use App\Http\Middleware\EnsureTenantContext;
use App\Http\Middleware\ResolveTenantContext;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'tenant.resolve' => ResolveTenantContext::class,
            'tenant' => EnsureTenantContext::class,
            'permission' => EnsurePermission::class,
            'support.agent' => EnsureSupportAgent::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
