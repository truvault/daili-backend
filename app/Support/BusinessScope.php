<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;

/**
 * Immutable description of the tenant window a query or mutation runs in.
 *
 * Services accept this instead of reaching into the request, which keeps
 * queued jobs and console commands tenant-safe.
 */
final class BusinessScope
{
    /**
     * @param  list<string>|null  $locationIds  Optional explicit set of locations
     *                                          to include (used by consolidated
     *                                          reporting for members who are only
     *                                          assigned a subset of locations).
     */
    public function __construct(
        public readonly string $businessId,
        public readonly ?string $locationId = null,
        public readonly ?string $userId = null,
        public readonly bool $allLocations = false,
        public readonly ?array $locationIds = null,
    ) {}

    public function appliesToAllLocations(): bool
    {
        return $this->allLocations || $this->locationId === null;
    }

    public function applyTo(Builder $query): Builder
    {
        $query->where($query->qualifyColumn('business_id'), $this->businessId);

        if ($this->locationIds !== null) {
            $query->whereIn($query->qualifyColumn('location_id'), $this->locationIds);
        } elseif (! $this->appliesToAllLocations()) {
            $query->where($query->qualifyColumn('location_id'), $this->locationId);
        }

        return $query;
    }

    public function applyToInventory(Builder $query): Builder
    {
        return $this->applyTo($query);
    }

    public function locationKey(): string
    {
        return $this->appliesToAllLocations() ? 'all' : (string) $this->locationId;
    }
}
