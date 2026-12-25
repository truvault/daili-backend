# DAILI Multi-Tenant Business Management System — Technical Report

Status: implemented and verified in the local repository.
Verification: `php artisan test` → **21 passed (138 assertions)**; `npm run build` → **passed**; targeted `pint --test` on tenancy files → **passed**; live HTTP smoke test against `php artisan serve` → **passed**.

This report also serves as the Phase 1 architecture audit required by `task.md` §2.

---

## 1. Architecture audit (what existed)

| Area | Finding |
| --- | --- |
| Backend | Laravel 12.56 / PHP 8.3, Sanctum token auth, UUID primary keys, service classes (`BusinessService`, `InventoryService`, `AppServices`). |
| Frontend | React 18 + TypeScript + Vite, Zustand stores, React Router, Tailwind 4 design tokens, mobile-first PWA shell. |
| Data | MySQL in local use, SQLite in-memory for tests. Existing personal finance tables (`users`, `wallets`, `virtual_accounts`, `savings_goals`, `transactions`, `autosave_streaks`, `bank_accounts`) and business tables (`business_profiles`, `ledger_entries`, `debtors`, `debtor_payments`, `levy_receipts`, `levy_incidents`, inventory tables). |
| Business scoping before change | Ledger/inventory/credit/shield rows carried `user_id`; `ledger_entries.business_id` existed but was not a tenancy boundary. Inventory/credit/shield had no business or location columns. |
| Authz before change | Authenticated-user ownership only; no roles, memberships, or location-scoped permissions. |
| Data access before change | Queries filtered by `user_id`; no `business_id`/`location_id` enforcement. |
| Savings | Personal by design; `transactions` are immutable (`updating` throws). |
| Dashboard | User/business summary computed from ledger sums via `BusinessService`. |

Conclusion: a real tenant boundary had to be introduced in the database, middleware, services, controllers and frontend state. Personal savings had to remain out of the business tenant model.

---

## 2. Tenant data model

New migrations:

- `2026_11_05_000001_create_business_tenancy_tables.php`
- `2026_11_05_000002_create_rbac_tables.php`
- `2026_11_05_000003_add_tenancy_to_business_tables.php`

New/changed tables:

- `businesses`, `business_locations`, `business_memberships`, `business_membership_locations`, `business_invitations`, `user_contexts`, `audit_logs`.
- RBAC: `roles`, `permissions`, `role_permissions`, `membership_permissions`.
- Tenancy columns added to operational tables: `ledger_entries`, `inventory_items`, `inventory_lots`, `inventory_movements`, `debtors`, `debtor_payments`, `levy_receipts`, `levy_incidents`, `business_profiles`.
  - `business_id` (business ownership), `location_id` (operational location), `recorded_by_user_id` (attribution), plus indexes.
- `inventory_items` keeps per-location stock; product identity is per location row, preserving SKU/cost/sale/restock/adjust logic.

Key constraints:

- Membership links user ↔ business with `role` and `status`.
- Membership ↔ location access is explicit through `business_membership_locations`.
- Every operational row is scoped by `business_id`, and every location-specific row by `location_id`.
- Duplicate user accounts are not created; users join businesses through memberships.

Personal finance tables were deliberately left out of the tenancy migration.

---

## 3. Roles and permissions

`app/Support/Permissions.php` defines the permission catalogue and role defaults. Permission checks are enforced in backend controllers via `Controller::authorizePermission()` against `TenantContext::can()`.

| Role | Scope summary |
| --- | --- |
| Owner | All permissions, all locations, consolidated reporting, locations/team management. |
| Administrator | All operational/admin permissions except `business.manage`; owner-only restrictions on managing admins. |
| Manager | Assigned locations; ledger, inventory, credit, shield; no consolidated reporting or member management. |
| Sales rep | Assigned locations; record sales, sell inventory, view own records. |
| Inventory officer | Assigned locations; inventory view/manage; no sales/expense writes. |
| Accountant | Assigned locations; read-only ledger/reports, consolidated reporting, audit view. |

`membership_permissions` supports per-member overrides (allow/deny) on top of role defaults. `PermissionService::forMembership()` returns `[]` for non-active memberships, so suspension/removal revokes access immediately on the next request.

Owners are always authorised regardless of the stored permission list; all other users require the explicit permission.

---

## 4. Request / tenant resolution

`app/Http/Middleware/ResolveTenantContext.php` runs after Sanctum on business routes:

1. Resolve the business from `X-Business-Id`, then the persisted `user_contexts.active_business_id`, then the user's first active membership, then auto-provisioning.
2. Validate the business exists, is active, and the user has a membership.
   - Invalid explicit business header → `403`.
   - Invalid/missing membership without an explicit header → falls back to an active membership.
3. Compute accessible location IDs:
   - Owner → all active locations in the business.
   - Member → only assigned active locations.
4. Resolve `X-Location-Id`:
   - `all` → allowed only for owner or `reports.consolidated`.
   - explicit id → must be in accessible IDs, otherwise `403`.
   - no header → persisted active location if still accessible, else first accessible location.
5. Build `TenantContext` (business, membership, location, all-locations flag, permissions, accessible IDs).
6. Persist the resolved context on `user_contexts`.

`Controller::resolveLocationId()` is used by writes and aborts `422 Select a location to continue.` when the request is in all-locations mode with no specific location. This is why the frontend hides/disables write actions in the all-locations view.

`BusinessScope` (`app/Support/BusinessScope.php`) is the immutable query window passed to services. It now also supports an explicit `locationIds` set, used by consolidated reporting for members assigned to a subset of locations.

---

## 5. API changes

New endpoints:

- `GET /api/v1/auth/context` — active business/location, permissions, accessible locations, businesses, `can_view_consolidated`.
- `POST /api/v1/auth/context/switch` — validated business/location switch (`location_id: "all"` requires owner or consolidated permission).
- `GET|POST|PUT|DELETE /api/v1/business/locations` — location management (`locations.view` / `locations.manage`).
- `GET|POST|PUT|DELETE /api/v1/business/members` — team/invitations/access updates (`members.view` / `members.manage`).
- `GET /api/v1/business/invitations/pending`, `POST /api/v1/business/invitations/accept`.
- `GET /api/v1/business/reports/consolidated` — business-wide totals plus per-location breakdown (`reports.consolidated`).

Changed endpoints (all now tenant- and location-scoped):

- Ledger: `GET/POST/DELETE /business/ledger`, `GET /business/report`, `GET /business/insights`.
- Inventory: `GET/POST/PUT/DELETE /business/inventory`, `restock`, `sell`, `adjust`, `lots`.
- Credit: `GET/POST /business/credit`, `payment`, `remind`, `DELETE`.
- Shield: `GET /business/shield`, `POST receipt`, `POST incident`.
- Audit: `GET /business/audit` (`audit.view`) — latest 100 business actions, optional `location_id`; explicit locations are validated against the member's accessible locations (`403` otherwise), and rows include `location_id`.
- Dashboard/business profile reads.

Consolidated report contract:

```json
{
  "report": { "revenue_kobo": 0, "cogs_kobo": 0, "gross_profit_kobo": 0, "gross_margin": 0, "expenses_kobo": 0, "net_profit_kobo": 0, "withdrawals_kobo": 0, "sales_count": 0, "units_sold": 0 },
  "locations": [
    { "location": { "id": "...", "name": "...", "code": "..." }, "report": { "...": 0 } }
  ]
}
```

The consolidated totals are intentionally computed over every location the member can access, even when the member is currently working in a single-location context. They are summed from the existing `ledger_entries`; no synthetic ledger rows are created.

---

## 6. Frontend changes

- `services/api.ts`: tenant types (`TenantContextData`, `TenantBusiness`, `TenantLocation`, `BusinessMember`, invitations), endpoints (`contextApi`, `locationsApi`, `membersApi`, `invitationsApi`, `businessApi.consolidatedReport`), and request interceptor that injects `X-Business-Id` / `X-Location-Id`.
- `store/index.ts`: `useTenantStore` with context loading, switching, permission helper and reset on logout.
- `TenantSwitcher`: business/location picker with read-only “All locations” option, visible in `TopBar` and in every `FeaturePage` hero.
- `WriteLocationNotice`: all-locations banner prompting the user to choose a location before recording.
- `LocationsScreen`, `TeamScreen`: location management and membership/invitation management.
- `ActivityLogScreen`: employee activity feed backed by `/business/audit`, with location chips, search, refresh and actor/action/amount details; reachable from `TeamScreen` when the user has `audit.view`.
- `FeaturePage`: now shows the active tenant/location inside the shared hero.
- `App.tsx`: remounts the active feature when the tenant key changes (`business:location|all`), so screens reload data after any context switch.
- `InsightsScreen`: business/savings tabs plus a consolidated **Locations** tab (owner/consolidated users only) showing per-location revenue, gross profit, expenses, net profit and margin; duplicate fetch removed.
- Write guards in all all-locations contexts: `InventoryScreen`, `LedgerScreen`, `CreditScreen`, `ShieldScreen`, `AddSaleScreen`, `ExpenseForm` disable/deny writes and show the location notice; read-only views remain available.
- All new UI uses existing design tokens/components so light and dark themes, mobile layout and purple brand identity are preserved.

---

## 7. Migration strategy

`php artisan tenancy:backfill` (`app/Console/Commands/BackfillTenancy.php`):

1. Finds users with unscoped business rows (`ledger_entries`, `inventory_items`, `debtors`, `debtor_payments`, `levy_receipts`, `levy_incidents`, `business_profiles`).
2. Reuses an existing active business/membership, otherwise provisions a default business and default location.
3. Attaches business/location/`recorded_by_user_id` to those rows.
4. Attaches `inventory_lots` / `inventory_movements` via their item IDs.
5. Attaches `business_profiles` and persists `user_contexts`.
6. Supports `--dry-run` and `--chunk`.

`php artisan tenancy:verify` validates the resulting ownership and location consistency.

Guarantees:

- No existing account, credential or personal savings row is modified.
- Personal finance activity is never converted into business ledger activity.
- Existing ledger, inventory, credit and levy rows are preserved and only gain tenant columns.
- Migrations are additive; no destructive drops of business data.

Local MySQL backfill result: ledger 36, inventory items 2, debtors 2, debtor payments 3, levy receipts 1, lots 5, movements 25; verification passed.

---

## 8. Security controls

- Tenant boundary enforced in middleware, controllers and services, never only in the UI.
- `business_id`/`location_id` from headers or payloads are always checked against active membership and accessible locations.
- Cross-tenant access attempts return `403`; another location's inventory item returns `404`.
- Sales reps are additionally restricted to their own ledger rows when they lack `ledger.view.all`.
- Employee removal deletes the membership and clears the stored context; the next request is rejected.
- Audit logging records sensitive actions (`context.switched`, `location.created/updated`, `member.*`, etc.) with actor, business and location.
- Ledger writes keep idempotency keys and frozen cost data.
- Personal savings remain user-scoped and immutable.

---

## 9. Tests

`tests/Feature/TenancyTest.php` (11 tests) covers context resolution, ledger isolation/aggregation, staff location restrictions, permission denial, deletion denial, invitation acceptance, idempotency, audit logging, accountant consolidated access, and legacy backfill.

`tests/Feature/MultiLocationJourneyTest.php` (8 tests) covers:

1. Three locations / three sales reps with isolated ledgers and correct `recorded_by_user_id` attribution.
2. Cross-location sale attempt by a rep → `403`.
3. Owner consolidated view across all three locations.
4. Owner consolidated totals stay business-wide even when the active context is a single location.
5. Manager restricted to assigned location; other location and `all` → `403`; consolidated → `403`.
6. Inventory separation per location, cross-location sell → `404`, owner combined stock value (`20×100 + 10×100 = 300000` kobo).
7. Sale/expense attribution and consolidated per-location totals.
8. Member removal → immediate `403` on ledger and context switch.
9. Backfill preserves a personal `transactions` row.
10. Activity log requires `audit.view`; auditors can read their assigned location, and requesting another location → `403`.

Full suite: **21 passed (138 assertions)**.

### Live HTTP smoke test (user journey)

Run against a temporary user on the local database via `php artisan serve`:

1. Login with email/password → authenticated.
2. Load `/auth/context` → default business/location present, consolidated access true for owner.
3. Create a second location (`SMK2`) → `201`.
4. Record an expense at `MAIN` → `201`.
5. Create inventory independently at `MAIN` (10 units) and `SMK2` (5 units) → both `201`.
6. Sell 2 units from `MAIN` → `201`.
7. Switch context to `all` → `200`.
8. All-locations inventory → both locations (2 rows).
9. Write without a specific location → rejected `422`.
10. Select `SMK2` and record a sale → `201`.
11. Consolidated monthly report → 2 locations, 2 sales, revenue `80000` kobo, expenses `100000` kobo; `MAIN` `30000` and `SMK2` `50000`.

Smoke user, business, locations and operational rows were deleted afterwards; the local database was left clean.

---

## 10. Outstanding limitations / future work

- **Stock transfers between locations** are intentionally not implemented. The existing app had no transfer mechanism; `task.md` §7 asks to document this rather than ship an incomplete one. Recommended future feature: transfer-in/transfer-out records with FIFO lot movement.
- **Browser automation is not installed** (no Playwright/Cypress/Puppeteer). Verification is via Laravel HTTP feature tests plus the production build; a manual device smoke test is still advised for final sign-off.
- **Full-repository Pint is not clean** due to pre-existing unrelated files. Only the tenancy/change files were formatted and checked.
- **Production-data rehearsal**: local MySQL backfill and SQLite tests pass, but a staging copy of production data should be backed up and dry-run before deployment.
- **Pre-existing encoding artifacts** (mojibake) exist in some older frontend strings; they do not affect tenancy logic and were not mass-rewritten to keep the change set reviewable.
- **Payment method** is not currently a first-class ledger column; the existing schema records amount, references, notes and timestamps. If payment-method reporting is required, it should be added explicitly rather than inferred.
- **Location switching UI**: the all-locations view is read-only for operations; users must choose a specific location before writing, by design.

---

## 11. How to verify locally

```bash
php artisan migrate
php artisan tenancy:backfill --dry-run
php artisan tenancy:backfill
php artisan tenancy:verify
php artisan test
cd resources/js && npm run build
```
