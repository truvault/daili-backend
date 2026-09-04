# DAILI — Complete Setup Guide

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| PHP | 8.2+ | https://php.net |
| Composer | 2.x | https://getcomposer.org |
| Node.js | 20+ | https://nodejs.org |
| MySQL | 8.0+ | https://mysql.com |
| Git | any | https://git-scm.com |

---

## Step 1 — Clone & backend setup

```bash
# 1. Enter the project
cd daili

# 2. Install PHP dependencies
composer install

# 3. Copy environment file
cp .env.example .env

# 4. Generate application key
php artisan key:generate

# 5. Create the MySQL database
mysql -u root -p -e "CREATE DATABASE daili CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

---

## Step 2 — Configure .env

Open `.env` and fill in:

```env
# Database
DB_DATABASE=daili
DB_USERNAME=root
DB_PASSWORD=your_password

# Paystack (get from dashboard.paystack.com)
PAYSTACK_PUBLIC_KEY=pk_test_...
PAYSTACK_SECRET_KEY=sk_test_...

# Flutterwave (get from dashboard.flutterwave.com)
FLW_PUBLIC_KEY=FLWPUBK_TEST-...
FLW_SECRET_KEY=FLWSECK_TEST-...
FLW_SECRET_HASH=your_webhook_hash

# Which provider to use by default
PAYMENT_PROVIDER=paystack

# Claude AI coach (get from console.anthropic.com)
ANTHROPIC_API_KEY=sk-ant-...
```

---

## Step 3 — Database setup

```bash
# Run all migrations
php artisan migrate

# Seed demo data (creates test user: phone=08012345678, PIN=123456)
php artisan db:seed
```

---

## Step 4 — Frontend setup

```bash
# Go to frontend directory
cd resources/js

# Install Node dependencies
npm install

# Go back to root
cd ../..
```

---

## Step 5 — Run the project

Open **two terminals**:

**Terminal 1 — Laravel API:**
```bash
php artisan serve
# Runs on http://localhost:8000
```

**Terminal 2 — React frontend:**
```bash
cd resources/js
npm run dev
# Runs on http://localhost:3000
# Proxies /api/* → http://localhost:8000
```

Open http://localhost:3000 in your browser.

**Demo login:** phone `08012345678` → OTP (check Laravel log) → PIN `123456`

---

## Step 6 — Queue & scheduler (for auto-save + streaks)

```bash
# Run the queue worker (processes webhooks, notifications)
php artisan queue:work --queue=default --tries=3

# Run the scheduler (in production, add to crontab instead)
php artisan schedule:work
```

**Production crontab entry:**
```cron
* * * * * cd /var/www/daili && php artisan schedule:run >> /dev/null 2>&1
```

---

## Step 7 — Webhook setup (local dev)

Use ngrok to expose your local server for payment webhooks:

```bash
# Install ngrok: https://ngrok.com
ngrok http 8000

# Copy the https URL, e.g. https://abc123.ngrok.io
# Set in Paystack dashboard:
#   Webhook URL: https://abc123.ngrok.io/api/v1/webhooks/paystack
# Set in Flutterwave dashboard:
#   Webhook URL: https://abc123.ngrok.io/api/v1/webhooks/flutterwave
```

---

## Project structure

```
daili/
├── app/
│   ├── Http/Controllers/Api/
│   │   └── AllControllers.php     ← Auth, Wallet, Goals, AutoSave,
│   │                                 Transactions, Coach, Webhook, Dashboard
│   ├── Models/
│   │   ├── User.php
│   │   ├── Wallet.php
│   │   ├── Transaction.php
│   │   ├── OtherModels.php        ← SavingsGoal, Streak, AutoSaveConfig,
│   │                                 VirtualAccount
│   ├── Services/
│   │   ├── WalletService.php      ← Core financial logic
│   │   ├── AppServices.php        ← StreakService, CoachService, OtpService
│   │   └── Payment/
│   │       └── PaymentProviders.php ← Interface + Paystack + Flutterwave + Manager
│   ├── Jobs/
│   │   └── ScheduledJobs.php      ← RunAutoSaveJob, CheckStreakRiskJob
│   └── Providers/
│       └── AppServiceProvider.php ← DI bindings, rate limiting
├── database/
│   ├── migrations/                ← 6 migration files
│   └── seeders/DatabaseSeeder.php
├── routes/
│   ├── api.php                    ← All API routes (versioned /api/v1/*)
│   └── console.php                ← Scheduled tasks
├── config/services.php            ← Paystack, Flutterwave, Anthropic config
├── resources/js/                  ← React + Vite frontend
│   ├── src/
│   │   ├── services/api.ts        ← Axios + all typed API calls
│   │   ├── store/index.ts         ← Zustand stores (auth, dashboard, UI)
│   │   ├── hooks/useVoiceCommand.ts ← Web Speech API + Nigerian command parser
│   │   ├── screens/               ← HomeScreen, LoginScreen, + 4 others
│   │   ├── components/layout/     ← BottomNav with voice button
│   │   ├── App.tsx                ← Shell, routing, voice overlay
│   │   └── main.tsx               ← Entry point
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── package.json
└── .env.example
```

---

## API reference (all endpoints)

### Auth (public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/request-otp` | Send OTP to phone |
| POST | `/api/v1/auth/verify-otp` | Verify OTP |
| POST | `/api/v1/auth/register` | Complete registration |
| POST | `/api/v1/auth/logout` | Revoke token |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/dashboard` | Full home screen data (one round trip) |

### Wallet
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/wallet` | Balance + virtual account |
| POST | `/api/v1/wallet/save` | Manual save |
| POST | `/api/v1/wallet/withdraw` | Initiate withdrawal (PIN required) |

### Goals
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/goals` | List active goals |
| POST | `/api/v1/goals` | Create goal |
| GET | `/api/v1/goals/{id}` | Goal detail |
| DELETE | `/api/v1/goals/{id}` | Delete goal |

### Auto-save
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/auto-save` | Get config |
| PUT | `/api/v1/auto-save` | Update config |

### Transactions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/transactions` | Paginated list (filter by type) |

### Misc
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/streak` | Current streak |
| GET | `/api/v1/coach/message?trigger=X` | AI coach message |
| GET | `/api/v1/profile` | User profile |
| PUT | `/api/v1/profile` | Update profile |
| PUT | `/api/v1/profile/pin` | Change PIN |

### Webhooks (public, signature-validated)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/webhooks/paystack` | Deposit/transfer events |
| POST | `/api/v1/webhooks/flutterwave` | Deposit/transfer events |

---

## Voice commands (React frontend)

The app supports Nigerian voice commands via the Web Speech API.
Hold the microphone button in the bottom nav to speak.

| Say | Action |
|-----|--------|
| "Save 500" / "Abeg save 500" | Saves ₦500 to general savings |
| "Save 1000 for rent" | Saves ₦1,000 toward Rent goal |
| "Check balance" / "How much I get" | Reads out your balance |
| "Show streak" / "How many days" | Reports current streak |
| "My goals" / "How far my rent" | Reports top goal progress |
| "Withdraw 2000" | Directs user to withdrawal screen |

---

## Production deployment checklist

- [ ] Set `APP_ENV=production` and `APP_DEBUG=false`
- [ ] Run `php artisan config:cache && php artisan route:cache`
- [ ] Run `php artisan optimize`
- [ ] Run `cd resources/js && npm run build` (outputs to `public/build/`)
- [ ] Set up MySQL with proper credentials
- [ ] Configure a process manager (Supervisor) for queue workers
- [ ] Add crontab entry for Laravel scheduler
- [ ] Set webhook URLs in Paystack and Flutterwave dashboards
- [ ] Enable HTTPS (Certbot / Let's Encrypt)
- [ ] Set `SANCTUM_STATEFUL_DOMAINS` to your production domain

---

## Next features to build (Phase 2)

- [ ] Push notifications via Firebase (FCM)
- [ ] KYC screen (BVN/NIN collection + verification)
- [ ] Goal completion celebration animation
- [ ] Agent network onboarding + transactions
- [ ] SMS OTP via Termii integration
- [ ] Analytics dashboard (admin)
- [ ] Withdrawal history with bank logos
