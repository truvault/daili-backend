<?php

namespace App\Services\Tenancy;

use App\Models\Business;
use App\Models\BusinessLocation;
use App\Models\BusinessMembership;
use App\Models\User;
use App\Support\BusinessScope;
use App\Support\Permissions;

class TenantContext
{
    private ?User $user = null;

    private ?Business $business = null;

    private ?BusinessLocation $location = null;

    private ?BusinessMembership $membership = null;

    private bool $allLocations = false;

    /** @var list<string> */
    private array $permissions = [];

    /** @var list<string> */
    private array $locationIds = [];

    public function setUser(?User $user): void
    {
        $this->user = $user;
    }

    public function set(
        User $user,
        Business $business,
        BusinessMembership $membership,
        ?BusinessLocation $location,
        bool $allLocations,
        array $permissions,
        array $locationIds,
    ): void {
        $this->user = $user;
        $this->business = $business;
        $this->membership = $membership;
        $this->location = $location;
        $this->allLocations = $allLocations;
        $this->permissions = array_values(array_unique($permissions));
        $this->locationIds = array_values(array_unique($locationIds));
    }

    public function user(): ?User
    {
        return $this->user;
    }

    public function business(): ?Business
    {
        return $this->business;
    }

    public function location(): ?BusinessLocation
    {
        return $this->location;
    }

    public function membership(): ?BusinessMembership
    {
        return $this->membership;
    }

    public function hasTenant(): bool
    {
        return $this->business !== null && $this->membership !== null;
    }

    public function businessId(): ?string
    {
        return $this->business?->id;
    }

    public function locationId(): ?string
    {
        return $this->location?->id;
    }

    public function allLocations(): bool
    {
        return $this->allLocations;
    }

    public function isOwner(): bool
    {
        return $this->membership?->role === 'owner';
    }

    /** @return list<string> */
    public function permissions(): array
    {
        return $this->permissions;
    }

    public function can(string $permission): bool
    {
        if (! $this->hasTenant()) {
            return false;
        }

        if ($this->isOwner()) {
            return true;
        }

        return in_array($permission, $this->permissions, true);
    }

    /** @return list<string> */
    public function locationIds(): array
    {
        return $this->locationIds;
    }

    public function scope(): BusinessScope
    {
        if (! $this->hasTenant()) {
            throw new \RuntimeException('Tenant context has not been resolved.');
        }

        return new BusinessScope(
            businessId: $this->business->id,
            locationId: $this->location?->id,
            userId: $this->user?->id,
            allLocations: $this->allLocations,
        );
    }

    public function requiresConsolidatedPermission(): bool
    {
        return $this->allLocations;
    }

    public function canSeeConsolidated(): bool
    {
        return $this->can(Permissions::REPORTS_CONSOLIDATED);
    }
}
