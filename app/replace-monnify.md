# DAILI — COMPLETE MONNIFY REPLACEMENT WITH ANCHOR PAYMENT INFRASTRUCTURE

## 1. PROJECT OBJECTIVE

Completely migrate Daili's existing financial infrastructure from Monnify to Anchor.

Anchor must become the sole active external financial infrastructure provider for Daili.

This is a complete provider replacement, not a partial integration.

The following requirements are mandatory:

- Remove Monnify from all active financial operations.
- Replace Monnify-dependent services with Anchor implementations.
- Replace Monnify-specific API integrations.
- Replace Monnify-specific webhook processing.
- Replace Monnify-specific account provisioning.
- Replace Monnify-specific transaction verification.
- Replace Monnify-specific transfer processing.
- Replace Monnify-specific balance and payment synchronisation.
- Remove Monnify as a fallback provider.
- Ensure all supported financial operations use Anchor.

Do not leave dormant Monnify execution paths that can accidentally be activated.

## 2. FIRST STEP: COMPLETE FINANCIAL ARCHITECTURE AUDIT

Before modifying any code, inspect the entire existing application.

Identify:

1. Every Monnify API integration.
2. Every Monnify service and controller.
3. Every Monnify-related environment variable.
4. Every payment and transfer endpoint.
5. Every wallet and account provisioning service.
6. Every transaction model and database relationship.
7. Every webhook endpoint.
8. Every payment verification mechanism.
9. Every ledger posting mechanism.
10. Every frontend component depending on Monnify.
11. Every scheduled task or background job involving Monnify.
12. Every reconciliation and transaction status process.

Produce a complete Monnify dependency map.

Identify which existing financial features depend on Monnify and document how each will be replaced.

Do not begin destructive modifications before completing this audit.

## 3. ANCHOR API INTEGRATION

Use the Anchor sandbox API documentation and credentials supplied by the project owner.

Study the documentation before implementation.

Verify the actual supported endpoints, authentication requirements, request formats, response formats, webhook events, transaction states and operational limitations.

Do not invent endpoints or assume Anchor supports a Monnify feature in the same way.

Create an Anchor capability mapping covering:

- Customer registration.
- Customer identification and KYC.
- Bank account provisioning.
- Virtual accounts, where supported.
- Wallet or account balance operations.
- Incoming payments.
- Bank transfers.
- Beneficiary verification.
- Outgoing payments.
- Transaction status verification.
- Webhooks.
- Statements.
- Reversals.
- Refunds.
- Reconciliation.
- Supported currencies.

Clearly document unsupported capabilities and any additional requirements.

## 4. CENTRALISE ALL FINANCIAL OPERATIONS THROUGH ANCHOR

Create or adapt a central Anchor integration service.

The frontend must communicate exclusively with Daili's backend.

Daili's backend must communicate with Anchor through the central integration layer.

No frontend component should directly call Anchor APIs.

Maintain separation between:

- Application business logic.
- Wallet and account management.
- Internal ledger operations.
- Anchor API communication.
- Webhook processing.
- Transaction reconciliation.

Reuse existing working financial abstractions where appropriate.

Do not introduce unnecessary competing services.

## 5. MIGRATE ALL FINANCIAL FEATURES

Identify and migrate every existing Monnify-dependent feature.

The migration must cover all applicable operations:

### Customer and account management
- Customer creation.
- Customer verification.
- KYC processes.
- Account provisioning.
- Virtual account management, where supported.
- Account information retrieval.

### Money management
- Wallet funding.
- Incoming transfers.
- Outgoing transfers.
- Bank transfers.
- Internal transfers where applicable.
- Account balance synchronisation.
- Transaction history.

### Financial transaction management
- Payment initiation.
- Payment verification.
- Transaction status updates.
- Failed transaction handling.
- Pending transaction handling.
- Reversals.
- Refunds.
- Reconciliation.

Preserve existing user-facing functionality wherever possible.

Do not remove a working feature simply because its current implementation uses Monnify.

Where Anchor does not support an existing capability, document the limitation and propose an appropriate solution for approval. Do not silently remove the capability or retain Monnify as a fallback.

## 6. INTERNAL LEDGER AND FINANCIAL INTEGRITY

Daili's internal ledger must remain intact.

Anchor is the external financial infrastructure provider. Daili remains responsible for its internal accounting and financial recordkeeping.

Preserve:

- Double-entry accounting where implemented.
- Debit and credit integrity.
- Transaction references.
- Idempotency.
- Immutable financial records.
- Audit trails.
- Transaction status management.
- Reversal entries.
- Reconciliation.

Never credit a customer's account based solely on a frontend success response.

Never mark a transfer as completed merely because Anchor accepted the initial request.

Verify the final transaction status using the appropriate authoritative Anchor confirmation mechanism.

Prevent duplicate credits and duplicate debits.

Ensure failed, reversed and pending transactions are handled correctly.

## 7. WEBHOOK MIGRATION

Replace Monnify webhook processing with Anchor's documented webhook mechanism.

Implement:

- Signature or authentication verification.
- Event validation.
- Duplicate event protection.
- Idempotent processing.
- Replay protection.
- Safe transaction status transitions.
- Webhook event logging.
- Recoverable failure handling.
- Secure processing of financial events.

Handle duplicate and out-of-order webhook delivery safely.

Do not trust unverified incoming webhook requests.

## 8. REMOVE MONNIFY COMPLETELY

After Anchor integration and testing are successful:

Search the entire codebase for Monnify dependencies.

Remove:

- Active Monnify service implementations.
- Monnify API execution paths.
- Monnify-specific controllers where obsolete.
- Monnify-specific webhook handling.
- Monnify-specific frontend integrations.
- Monnify fallback mechanisms.
- Obsolete Monnify environment configuration.
- Obsolete Monnify-specific scheduled tasks.

Remove unused dependencies where safe.

Preserve historical Monnify transaction records and references.

Existing customers must not lose their transaction history.

Do not delete or rewrite historical financial records.

The final application must have no active Monnify payment route.

## 9. ENVIRONMENT CONFIGURATION

Configure separate environments:

- Local development.
- Anchor sandbox.
- Anchor production.

Store credentials securely using environment variables.

Never expose API credentials in frontend code.

Never commit credentials to source control.

Validate required configuration before attempting financial operations.

Do not mix sandbox and production credentials.

## 10. EXISTING CUSTOMER AND TRANSACTION MIGRATION

Protect existing customers and financial data.

Existing customers must not be forced to register again simply because the financial provider is changing.

Investigate how existing customer identities and financial accounts map to Anchor's customer and account models.

Do not assume that old Monnify account numbers automatically become Anchor account numbers.

If account replacement or customer migration is required, design an explicit migration procedure.

Preserve:

- Customer IDs.
- Existing account ownership.
- Historical transactions.
- Existing balances.
- Transaction references.
- Audit records.
- Existing ledger entries.

Do not automatically transfer or recreate customer funds.

Any operation affecting real customer funds must have an explicit, verified migration and reconciliation procedure.

## 11. TESTING

Use Anchor sandbox for integration testing.

Test:

1. Customer creation.
2. Customer verification.
3. Account provisioning.
4. Incoming payments.
5. Wallet funding.
6. Outgoing bank transfers.
7. Beneficiary verification.
8. Transaction verification.
9. Webhook authentication.
10. Duplicate webhook delivery.
11. Idempotency.
12. Pending transactions.
13. Failed transactions.
14. Reversals.
15. Refunds where supported.
16. Ledger posting.
17. Balance accuracy.
18. Reconciliation.
19. API timeouts.
20. Invalid provider responses.
21. Historical Monnify transaction accessibility.
22. Confirmation that no active Monnify route remains.

Do not perform real-money transactions during development testing.

## 12. IMPLEMENTATION PHASES

Execute the work in the following order:

Phase 1: Complete Monnify dependency audit.

Phase 2: Anchor API documentation review and capability mapping.

Phase 3: Anchor service architecture.

Phase 4: Customer and account provisioning migration.

Phase 5: Incoming payments and wallet funding.

Phase 6: Outgoing transfers and beneficiary verification.

Phase 7: Webhook and transaction status migration.

Phase 8: Internal ledger integration and reconciliation.

Phase 9: Frontend integration and regression testing.

Phase 10: Remove all active Monnify dependencies.

Phase 11: Final sandbox acceptance testing.

Phase 12: Production readiness assessment.

Do not skip phases.

Do not switch production financial operations until all critical tests pass and the migration has been approved.

## 13. STRICT DEVELOPMENT RULES

- Audit before editing.
- Preserve existing working features.
- Do not delete unrelated code.
- Do not rewrite the entire financial architecture unnecessarily.
- Do not change unrelated UI components.
- Do not alter the existing design system without necessity.
- Preserve both light and dark modes.
- Maintain backward compatibility with existing customer records.
- Use database migrations safely.
- Do not reset the database.
- Do not fabricate successful test results.
- Document every important architectural modification.

## 14. FINAL ACCEPTANCE CRITERIA

The project is complete only when:

1. Anchor handles all supported active financial operations.
2. Monnify is completely removed from active execution paths.
3. No automatic Monnify fallback exists.
4. Existing customers retain their accounts and historical records.
5. Customer balances remain accurate.
6. Daili's internal ledger remains consistent.
7. Incoming payments work correctly.
8. Outgoing transfers work correctly.
9. Webhooks are authenticated and idempotent.
10. Transaction reconciliation works.
11. All critical sandbox tests pass.
12. Existing financial features remain operational.

## 15. FINAL DELIVERABLE

Provide a comprehensive implementation report containing:

- Initial Monnify architecture.
- New Anchor architecture.
- Anchor capabilities implemented.
- Unsupported Anchor capabilities.
- Database changes.
- API changes.
- Frontend changes.
- Webhook implementation.
- Ledger integration.
- Removed Monnify dependencies.
- Tests executed and actual results.
- Remaining limitations.
- Production deployment requirements.

Do not claim that Monnify has been completely replaced until the entire codebase and all active financial execution paths have been verified.
