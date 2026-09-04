# DAILI IMPLEMENTATION PLAN

## Current State Summary

**Savings Platform (~7,000 lines)** — Fully built:
- Auth (OTP, registration, PIN), Wallet (2-layer model), Save/Withdraw/Transfer
- Goals (soft/hard locks), Auto-save, Streaks, AI Coach (5 languages)
- Transaction history, Stats, Profile settings, Voice commands
- Dark theme only, hardcoded surface colors

**Business Health (0% built)** — From `daili.md`:
- Smart Ledger, Credit Book, Levy Shield, Insights Hub

**Missing:** Light theme, mode switcher, PWA, push notifications, SMS reminders

---
4
## Architecture: Single App, Switchable Mode

- Mode toggle on home screen: "Personal Savings" ↔ "Business Health"
- Each mode has its own bottom nav
- Shared: Auth, Wallet, Profile, Notifications
- Savings: Home, History, Goals, Stats, Profile
- Business: Ledger, Credit, Shield, Insights, Settings

---

## Phase 1: Light Theme System

**Why first:** Every subsequent UI work needs theme tokens.

- Refactor `index.css` to CSS custom properties with light default + dark override
- Create `ThemeContext` with toggle + localStorage persistence
- Convert all hardcoded colors to semantic theme tokens across all screens
- Add theme toggle to Settings

**Files:** `index.css`, `App.tsx`, `store/index.ts`, all screens (~12 files modified)
**New:** `context/ThemeContext.tsx`

---

## Phase 2: Mode Switcher Architecture

- Add `activeMode` to UI store
- Create `ModeSwitcher` component (pill toggle at top of home)
- Create `BusinessNav` (5 tabs: Ledger, Credit, Shield, Insights, Settings)
- Update `App.tsx` to render correct nav + screens per mode

**New:** `components/layout/BusinessNav.tsx`, `components/layout/ModeSwitcher.tsx`
**Modified:** `store/index.ts`, `App.tsx`

---

## Phase 3: Smart Ledger

**Backend:** BusinessProfile + LedgerEntry models, migrations, controller, routes
**Frontend:** LedgerScreen (3-category entry, daily P&L, entry list)

Design:
```
┌──────────────────────────────┐
│  Chidi's Provisions Store     │
│  Balance: ₦26,000            │
├──────────────────────────────┤
│  [Sale] [Expense] [Stock]    │
│  Item: [__________] ₦[____] │
│  [+ Add]                     │
├──────────────────────────────┤
│  TODAY'S ENTRIES             │
│  + Rice, 3 bags    ₦24,000  │
│  - Transport       ₦1,500   │
│  + Garri restock   ₦9,000   │
└──────────────────────────────┘
```

---

## Phase 4: Credit Book + Levy Shield

**Credit Book:** Debtor model, payments, reminders, collection metrics
**Levy Shield:** Receipt generation, incident reports, community log

---

## Phase 5: Insights Hub

- 6-week cash flow chart (Recharts)
- Credit-readiness score (0-100%, circular progress)
- Quick stats, export reports (CSV/PDF)

---

## Phase 6: Polish, PWA & Production

- Service worker, offline caching, FCM push notifications
- SMS gateway for reminders, skeleton loaders, haptic feedback
- Goal celebration animation, responsive refinements

---

## Estimated Scope

| Phase | New Files | Lines (est.) |
|-------|-----------|-------------|
| 1 - Light Theme | ~3 new, ~12 modified | ~800 |
| 2 - Mode Switcher | ~3 new, ~4 modified | ~500 |
| 3 - Smart Ledger | ~7 new, 1 migration, 1 controller | ~2,000 |
| 4 - Credit + Shield | ~12 new, 4 migrations, 2 controllers | ~3,000 |
| 5 - Insights Hub | ~3 new, routes | ~1,200 |
| 6 - Polish/PWA | ~5 new, modified | ~1,000 |
| **Total** | **~33 new files** | **~8,500 lines** |

---

## Build Status Tracker

- **Phase C (build unblock):** `tsconfig.json` added (build now passes, 0 tsc errors); translations `TranslationKey` exported + de-duplicated across 5 languages; `useVoiceCommand` Web Speech API shims; `HomeScreen`/`PredictionSettings`/`InsightsScreen` type fixes; `index.html` mojibake fixed; `manifest.webmanifest` + `favicon.svg` created.
- **Phase A1 (inter-module automation):** Credit payment now auto-creates a `LedgerEntry(type='sale', category='credit')` so credit repayments count toward days-logged / credit score. ✅
- **Phase A2 (reminders / WhatsApp):** `phone` + `reminder_count` + `last_reminded_at` on `debtors` (migration `000005`, ran OK); `Debtor` model fillable/casts updated; `creditStore` accepts phone; `debtorShape` returns new fields; new endpoint `POST /business/credit/{id}/remind` → `creditRemind` increments count + returns ready-to-share `template`; route registered (5 credit routes now). Frontend: phone input on add-debtor, per-debtor **Remind** button + reminder modal with **WhatsApp wa.me deep link** (auto `234` prefix) + **copy-to-SMS**; `Debtor` type + `credit.add({phone})` + `credit.remind(id)` in `api.ts`. ✅
- **Phase A3 (Levy Shield QR/verify + pattern):** `verification_hash` column on `levy_receipts` (migration `000006`, ran OK); `receiptStore` computes deterministic SHA-256 code; `shieldIndex` now returns `patterns` (recurring demander ≥3× / hotspot location ≥3×, max 3). Frontend: `verification_hash` copy-on-tap on each verified receipt, **pattern-detection alert banner** above the community log; `LevyPattern` type + `verification_hash` in `api.ts`. ✅
- **Phase A4 (export + simulation):** Insights **Export report (CSV)** button (fetches full ledger, builds report) + **60-day projection card** (projected score at day 60, avg daily revenue run-rate, consistency check). ✅
- **Phase A5 (onboarding):** `BusinessOnboarding` gate in business mode (mode choice → business name/type saved → optional first sale via ledger), localStorage-guarded. ✅
- **Phase B1+B2 (scheduler + notifier + in-app UI):** `NotifierService` (credit overdue reminders, ledger-consistency nudges, levy hotspot alerts; `notifyOnce` dedupes per user+type+day) + `daili:generate-notifications` command scheduled 08:00 daily. Shared **NotificationBell** in the ModeSwitcher top bar (both modes) with unread badge + bottom-sheet list (list/read/read-all), polling + focus refresh. ✅
- **Phase B3 (WhatsApp consolidation):** `utils/whatsapp.ts` `buildWhatsAppLink()` used by CreditScreen Remind flow. ✅
- **Phase B4 (PWA + full FCM):** Installed `firebase`; `public/sw.js` (offline cache) + `public/firebase-messaging-sw.js` (lazy config via message); `src/firebase.ts` (init messaging, token → `profileApi.update({fcm_token})`); workers registered in `main.tsx`; push permission prompt after auth (guarded once); backend `PushService` (FCM HTTP v1 service-account JWT + legacy server-key fallback) + `POST /notifications/send`; NotifierService pushes on create; `.env.example` keys added (`FCM_*`, `VITE_FIREBASE_*`). Real FCM delivery works once keys are set. ✅
- **Daily spend budget vs actual (user-highlighted):** `daily_spend_budget_kobo` on users (migration `000007`); `BudgetController` (`GET/PUT /budget`) computing actual spending from `withdrawal` transactions **cumulatively** vs budget allowance (30-day lines), today's spent/remaining/over. Frontend `budgetApi`, `BudgetSummaryCard` on Home + `BudgetSheet` (today + cumulative 30-day spend-vs-allowance chart + edit) — compares spending against the budget cumulatively, never a flat per-day guess. ✅
- **All phases complete.** Build clean (tsc 0 errors), PHP lint clean. Full end-to-end push still needs real Firebase credentials dropped into `.env`.

---

## Next Work Items (user request 2026-08-27) — SAVED PLAN

User priorities (confirmed via Q&A):
1. **Light theme 2 text-color fix** — replace hardcoded dark-only text/input colors with semantic tokens on light surfaces.
2. **MySQL primary DB + SQLite cache** — `DB_CONNECTION=mysql` (DB `daili`, XAMPP 127.0.0.1:3306, root, empty pw; `pdo_mysql` enabled); `CACHE_STORE=sqlite` pointing at `database/database.sqlite`; **copy existing SQLite data** into MySQL.
3. **Email OTP / switch login to email** — email becomes primary login identifier; OTP delivered via SMTP Gmail (`truvault.dev@gmail.com` / `wbkwsxvhsvjuxsos` / tls / 587 / `MAIL_FROM_ADDRESS=truvault.dev@gmail.com`).
4. **Monnify as primary payment provider** — covers **both deposits** (reserved/virtual accounts) and **withdrawals** (disbursements); `PAYMENT_PROVIDER=monnify`.

### Implementation breakdown
- **Light theme:** `LoginScreen`, `LockScreen`, `ProfileSettings`, `OnboardingGuide`, `BusinessOnboarding`, `OtherScreens` (Stats), + any `text-white`/`text-gray-*` on `bg-surface-*`/`bg-surface-card` → `text-primary`/`text-secondary`/`text-muted`. Keep `text-white` only on true dark/brand bg (wallet hero, purple buttons, overlays).
- **MySQL + cache:**
  - `.env`: `DB_CONNECTION=mysql`, `DB_DATABASE=daili`, `DB_USERNAME=root`, `DB_PASSWORD=`; `CACHE_STORE=sqlite`.
  - `config/cache.php`: add `sqlite` store (`driver => 'database'`, `connection => 'sqlite'`) so cache/locks live in `database/database.sqlite` (uses existing `0001_01_01_000001_create_cache_table.php` on the sqlite connection).
  - Create `daili` DB in MySQL, `php artisan migrate` (MySQL), then one-off artisan command `daili:copy-sqlite-to-mysql` to copy rows (preserving UUID PKs + timestamps) from the `sqlite` connection into `mysql`.
- **Email OTP / email login:**
  - `users.email` becomes the primary login key (keep `phone` nullable); new migration to make `email` required-during-auth + update `otp_codes` to key on `email`.
  - `OtpService` (email-based generate/verify), `AuthController` (request/verify/register keyed by email), new `app/Mail/OtpMail.php` Mailable, SMTP wiring in `.env` (+ `MAIL_ENCRYPTION=tls` in `config/mail.php` smtp mailer).
  - Frontend `LoginScreen` phone→email field; `api.ts` `requestOtp(email)` / `verifyOtp(email,…)`.
- **Monnify:**
  - `app/Services/Payment/MonnifyProvider.php` (interface: createVirtualAccount via `/bank-transfer/reserved-accounts`; initiateTransfer via `/disbursements/initiate-single-transfer`; verify via `/merchant/transactions/query`; webhook sig = HMAC-SHA512 of raw body with `client_secret` vs `monnify-signature` header; parseDepositWebhook). Auth via `POST /auth/login` Basic(apiKey,secret) → accessToken (cached).
  - `PaymentManager::driver()` add `monnify`; `config/services.php` add `monnify` block; `.env` `PAYMENT_PROVIDER=monnify` + keys.
  - `WebhookController::monnify` + `Route::post('webhooks/monnify', …)` (matches existing paystack/flutterwave signature-check pattern).
- **Verification:** `php artisan config:clear`/`cache:clear`; `migrate` + copy row-count check; `php -l` new/edited PHP; `npx tsc --noEmit`; `npm run build`; `php artisan route:list` (confirm `webhooks/monnify`); test mail send + OTP email; Monnify init/verify test.

### Known gaps / blockers
- **Monnify credentials:** user supplied only the **secret key** (`MK_TEST_J2DUR7E1BL`) + contract id (`4939464659`, webhook secret blank). Monnify's token endpoint needs a separate **API key**, and webhook auth needs **client_secret**. Implementation proceeds with env placeholders; real Monnify endpoint testing blocked until those two values are added to `.env`.
