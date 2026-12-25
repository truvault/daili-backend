<?php

namespace App\Http\Controllers;

use App\Services\Tenancy\TenantContext;
use App\Support\BusinessScope;
use App\Support\Permissions;
use Illuminate\Http\Request;

abstract class Controller
{
    protected function tenant(): TenantContext
    {
        return app(TenantContext::class);
    }

    protected function authorizePermission(string $permission): void
    {
        abort_unless(
            $this->tenant()->can($permission),
            403,
            'You do not have permission to perform this action.',
        );
    }

    protected function resolveLocationId(Request $request, bool $required = true): ?string
    {
        $context = $this->tenant();
        $requested = $request->input('location_id') ?: $request->header('X-Location-Id');

        if ($requested && strtolower($requested) !== 'all') {
            abort_unless(
                in_array($requested, $context->locationIds(), true),
                403,
                'You do not have access to this location.',
            );

            return $requested;
        }

        if ($context->locationId()) {
            return $context->locationId();
        }

        if ($required) {
            abort(422, 'Select a location to continue.');
        }

        return null;
    }

    protected function applyLedgerVisibility($query)
    {
        $context = $this->tenant();

        if (! $context->can(Permissions::LEDGER_VIEW_ALL) && $context->user()) {
            $query->where('recorded_by_user_id', $context->user()->id);
        }

        return $query;
    }

    protected function ledgerRecordedBy(): ?string
    {
        $context = $this->tenant();

        return $context->can(Permissions::LEDGER_VIEW_ALL) ? null : $context->user()?->id;
    }

    protected function readScope(): BusinessScope
    {
        $context = $this->tenant();

        if ($context->allLocations()) {
            return $context->scope();
        }

        if (! $context->locationId()) {
            if ($context->isOwner() && $context->locationIds() !== []) {
                return new BusinessScope(
                    businessId: $context->businessId(),
                    locationId: $context->locationIds()[0],
                    userId: $context->user()?->id,
                );
            }

            abort(403, 'No locations are assigned to you. Ask the business owner to grant access.');
        }

        return new BusinessScope(
            businessId: $context->businessId(),
            locationId: $context->locationId(),
            userId: $context->user()?->id,
        );
    }

    protected function writeScope(Request $request): BusinessScope
    {
        $locationId = $this->resolveLocationId($request, true);

        return new BusinessScope(
            businessId: $this->tenant()->businessId(),
            locationId: $locationId,
            userId: $this->tenant()->user()?->id,
        );
    }
}
