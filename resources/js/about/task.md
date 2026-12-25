# PROJECT: DAILI MULTI-TENANT BUSINESS MANAGEMENT SYSTEM

## 1. PROJECT OBJECTIVE

Transform the existing Daili application from a predominantly single-business user environment into a secure, scalable, multi-tenant business management platform.

The objective is to allow one registered business to operate multiple physical business locations (shops, branches, outlets or stores) through a single unified Daili business account.

Each location must have its own operational environment, employees, sales records, expenses, inventory records, and financial ledger, while the parent business owner maintains centralised management and reporting capabilities.

This must be implemented as a genuine multi-tenant architecture, not merely a frontend feature that allows users to switch between shop names.

## 2. MANDATORY FIRST STEP: COMPLETE CODEBASE AUDIT

Before writing or modifying code:

1. Inspect the complete existing project structure.
2. Identify the frontend framework, backend framework, database, authentication system and existing architectural patterns.
3. Examine the existing user model, business-related models, financial models, sales records, expense records, inventory system, ledger, credit book, savings and reporting modules.
4. Identify all existing database relationships.
5. Identify how the current application determines the authenticated user's business context.
6. Examine existing APIs, middleware, controllers, services, repositories and frontend state management.
7. Identify all pages and components affected by multi-tenancy.
8. Review database migrations and existing production data.
9. Identify existing authorisation and permission mechanisms.
10. Examine how dashboard metrics are calculated.

Produce a detailed architecture audit before implementation.

Do not assume that the application uses a particular framework or database structure. Derive all technical decisions from the actual repository.

Do not delete, replace or rewrite working modules simply because a new architecture is being introduced.

Preserve existing features and user data.

## 3. CORE MULTI-TENANT DATA MODEL

Design an appropriate relational data model supporting:

A. Business/Tenant
B. Business Locations/Branches
C. User Accounts
D. Business Memberships
E. Roles and Permissions
F. Shop-specific Operational Records
G. Shop-specific Ledgers
H. Consolidated Business Reporting

A business must be capable of owning multiple locations.

A user may belong to multiple businesses where the existing account architecture permits it.

A user may also have access to multiple locations within a business.

Do not duplicate user accounts unnecessarily.

Use a membership-based relationship to associate users with businesses and locations.

Every business-owned operational record must have an enforceable business ownership relationship.

Every location-specific record must also have an enforceable location relationship.

Establish appropriate database constraints, indexes and foreign keys.

## 4. BUSINESS ORGANISATIONAL HIERARCHY

Implement the following logical hierarchy:

DAILI PLATFORM
  |
  |--- BUSINESS / TENANT
         |
         |--- BUSINESS OWNER
         |--- BUSINESS ADMINISTRATOR
         |
         |--- LOCATION A
         |      |--- Shop Manager
         |      |--- Sales Representative
         |      |--- Inventory Records
         |      |--- Sales Records
         |      |--- Expenses
         |      |--- Ledger
         |
         |--- LOCATION B
         |      |--- Shop Manager
         |      |--- Sales Representative
         |      |--- Inventory Records
         |      |--- Sales Records
         |      |--- Expenses
         |      |--- Ledger
         |
         |--- LOCATION C
                |--- Shop Manager
                |--- Sales Representative
                |--- Inventory Records
                |--- Sales Records
                |--- Expenses
                |--- Ledger

The hierarchy must support an unlimited practical number of locations without requiring separate business registrations.

## 5. USER ROLES AND PERMISSIONS

Implement role-based and location-scoped access control.

Suggested roles:

1. Business Owner
2. Business Administrator
3. Branch/Shop Manager
4. Sales Representative
5. Inventory Officer
6. Accountant/Finance Officer

The permission system must be granular.

Examples:

BUSINESS OWNER:
- Access all business locations.
- View consolidated business performance.
- View individual location performance.
- Create and deactivate locations.
- Invite and remove employees.
- Assign employees to locations.
- Manage roles and permissions.
- View all authorised business financial records.
- Access consolidated and location-specific reports.

BUSINESS ADMINISTRATOR:
- Manage assigned business operations.
- Manage employees and locations within assigned permissions.
- View authorised operational and financial information.

SHOP MANAGER:
- Access assigned shop or shops.
- Manage daily operations.
- View assigned shop sales and expenses.
- Manage permitted inventory operations.
- Review the shop ledger.

SALES REPRESENTATIVE:
- Record sales.
- Access permitted product information.
- View their own sales records.
- Perform explicitly authorised activities.
- No access to other locations or restricted financial records.

INVENTORY OFFICER:
- Manage stock records.
- Record restocking.
- Adjust stock where authorised.
- View stock movements and inventory reports.

ACCOUNTANT:
- Access authorised financial records.
- Review ledgers.
- Review financial reports.
- Export permitted financial information.

Do not rely on frontend visibility to enforce permissions.

All permissions must be verified on the backend.

## 6. LOCATION-SPECIFIC LEDGER ARCHITECTURE

This is a critical requirement.

Every business location must maintain its own financial records.

A shop's ledger must not be mixed with another shop's ledger.

The system must support:

- Location-specific income.
- Location-specific expenses.
- Location-specific sales.
- Location-specific withdrawals where applicable.
- Location-specific transaction history.
- Location-specific profit calculations.
- Location-specific financial reporting.

The business owner must also have access to a consolidated business ledger and reporting interface.

The consolidated view must aggregate the underlying location records without duplicating financial transactions.

Maintain the existing accounting principles and financial integrity of the application.

Where double-entry accounting exists, preserve it.

Never create artificial ledger entries simply to make consolidated reporting work.

All financial records must maintain appropriate references, timestamps, audit trails and idempotency protections.

## 7. INVENTORY MANAGEMENT

Inventory must become location-aware.

A product may exist in multiple locations, but stock quantities must be independently maintained for each location.

For example:

Product: Apple

Shop A: 20 packs
Shop B: 10 packs
Shop C: 35 packs

The business owner can view total stock across the business.

Each shop employee should only see and manage stock for authorised locations.

Preserve existing product registration, SKU generation, selling price, cost price, stock valuation, restocking and adjustment functionality.

Investigate whether the existing application already supports product transfers between locations.

If it does, adapt it safely.

If it does not, document it as a future enhancement rather than introducing an incomplete transfer mechanism.

## 8. SALES AND EXPENSE MANAGEMENT

Every sale must be associated with:

- Business.
- Location.
- Authenticated employee who recorded it.
- Product or service where applicable.
- Amount.
- Payment method.
- Timestamp.
- Relevant transaction references.

Every expense must be associated with the correct business and location.

The system must prevent employees from accidentally recording transactions under the wrong shop.

Where an employee has access to multiple locations, provide an explicit location selection.

## 9. BUSINESS SWITCHING AND LOCATION SWITCHING

Introduce a clear business/location context selector.

For the business owner:

- Select a business.
- View all locations.
- Switch between locations.
- Select an all-business overview.

For an employee:

- Display only assigned locations.
- Allow switching only between authorised locations.

The active location must be clearly visible throughout the application.

Do not allow stale location context to persist after access is revoked.

All location switches must be validated by the backend.

## 10. EXISTING USERS AND DATA MIGRATION

This application already has existing users, transactions, products and financial records.

Do not break existing accounts.

Develop a safe migration strategy.

Existing individual business users should retain access to their existing records.

Where appropriate, migrate existing business users into a default business and default location without changing their existing account credentials or losing their financial history.

Do not automatically convert personal financial activity into business financial activity.

Determine which records are personal and which are business-related before migration.

Migrations must be reversible where technically possible and tested against realistic production-like data.

## 11. DASHBOARD REDESIGN

Retain Daili's existing brand identity and dashboard structure.

Improve the dashboard to support multi-location operations.

Recommended additions:

- Business name.
- Active location selector.
- All-business overview.
- Location-specific revenue.
- Location-specific gross profit.
- Location-specific expenses.
- Location-specific profit margin.
- Business-wide performance summary.
- Shop performance comparison.
- Employee activity where authorised.

For business owners, provide a consolidated overview and the ability to drill down into individual locations.

For employees, display only their authorised operational dashboard.

Do not overload the mobile dashboard.

Keep the existing quick actions accessible.

## 12. LIGHT AND DARK MODE

Every new interface must work correctly in both existing themes.

Do not hardcode colours that only work in dark mode.

Use the application's established design tokens and styling conventions.

Preserve the existing Daili purple visual identity.

Maintain:
- Mobile responsiveness.
- Accessible contrast.
- Consistent spacing.
- Clear typography.
- Reusable components.
- Proper loading and empty states.

## 13. SECURITY REQUIREMENTS

Treat tenant isolation as a security boundary.

Implement:
- Backend tenant-scoped queries.
- Location-scoped authorisation.
- Secure membership validation.
- Protection against IDOR.
- Protection against cross-tenant data access.
- Audit logging for sensitive actions.
- Secure employee invitation and membership revocation.
- Appropriate database constraints.
- Secure session and context switching.

Never trust business_id or location_id supplied by the frontend without validating the authenticated user's membership and permissions.

## 14. TESTING REQUIREMENTS

Create comprehensive automated tests.

Test at least:

1. One business with three locations.
2. One owner accessing all locations.
3. Three sales representatives assigned separately.
4. Employee A attempting to access Shop B.
5. Employee B attempting to access Shop C.
6. Shop manager accessing an unauthorised location.
7. Consolidated business reporting.
8. Individual location ledger accuracy.
9. Inventory separation.
10. Sales attribution.
11. Expense attribution.
12. Employee removal and access revocation.
13. Existing user migration.
14. Existing transaction history preservation.
15. Direct API requests attempting cross-tenant access.

Test both successful and prohibited operations.

## 15. IMPLEMENTATION RULES

Work in controlled phases.

Phase 1: Audit and architecture report.

Phase 2: Database and tenancy architecture.

Phase 3: Membership, roles and permissions.

Phase 4: Location management.

Phase 5: Ledger, sales and expense integration.

Phase 6: Inventory integration.

Phase 7: Dashboard and frontend integration.

Phase 8: Migration and regression testing.

Do not begin the next phase until the current phase has been implemented, reviewed and tested.

Before every significant modification, inspect the relevant existing implementation.

Preserve unrelated working features and all existing user changes.

Do not perform destructive migrations or delete existing data.

## 16. FINAL ACCEPTANCE CRITERIA

The project is only complete when:

- One business can operate multiple locations.
- Employees can access the system remotely using their individual accounts.
- Each employee sees only authorised locations.
- Each shop has its own ledger and operational records.
- The owner can monitor every shop from one account.
- Consolidated reports are accurate.
- Inventory and sales are correctly location-scoped.
- Existing users and financial records remain intact.
- Both light and dark themes work.
- Automated tests verify tenant isolation.

Deliver a final technical report documenting the architecture, database changes, API changes, frontend changes, migration strategy, tests and outstanding limitations.

Do not claim completion based on frontend appearance alone.
