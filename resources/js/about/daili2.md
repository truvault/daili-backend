DAILI
Dailimoni
Product Specification & App Behaviour Guide
"A daily habit-forming system that uses money as the tool."
Version 1.0 · 2025 · Confidential
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 2
Confidential · DAILI / Dailimoni · 2025
Table of Contents
1. Product Overview & Philosophy ——
2. Target Users & Problems ——
3. Core Feature Specifications ——
4. App Behaviour & User Flows ——
5. Wallet & Savings Logic ——
6. AI Financial Coach ——
7. Notifications & Nudge System ——
8. Trust, Transparency & Security ——
9. Revenue Model ——
10. Success Metrics ——
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 3
Confidential · DAILI / Dailimoni · 2025
1. Product Overview & Philosophy
What is DAILI?
DAILI (Dailimoni) is a behaviour-first micro-saving platform designed for everyday Nigerians and Africans —
especially informal earners. It is not a bank. It is not a payment app. It is a financial discipline system that uses
familiar mobile flows, psychology, and cultural context to help users build consistent saving habits from as little as
■100 per day.
Core Philosophy
Behaviour over transactions. Every feature decision is judged by one question: does this make saving easier,
simpler, and more consistent?
Simplicity over features. No financial jargon. Minimal taps. Familiar flows like bank transfer and agents.
Trust over complexity. The app clearly shows where funds are held. No hidden charges. Instant feedback on
every action.
Consistency over volume. A ■100 save every day is celebrated more than a ■5,000 save once a month.
NON-CUSTODIAL MODEL
DAILI never holds user funds. All funds are stored with licensed banking partners. The app is purely a tracking and behaviour layer.
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 4
Confidential · DAILI / Dailimoni · 2025
2. Target Users & Problems Solved
Who DAILI is built for
Informal workers Traders, artisans, freelancers with daily or irregular income.
Daily income earners People who earn and spend in short cycles with little left over.
Low-discipline savers People who want to save but struggle with consistency.
Bank-distrustful users People who distrust formal banks or find fintech apps too complex.
Problems DAILI Solves
Problem DAILI Solution Priorit
y
Lack of saving discipline Auto-save + streaks + daily nudges create habitual behaviour without willpower. Core
Fear of hidden charges Transparent fee display, non-custodial model, clear fund location shown in app. Core
Reliance on ajo/esusu Goal-based savings mirrors familiar informal savings patterns digitally. Core
Low financial literacy AI coach communicates in Pidgin/local language, not financial jargon. Core
Complex fintech
interfaces
3-tap save flow, minimal navigation, no unnecessary features. Core
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 5
Confidential · DAILI / Dailimoni · 2025
3. Core Feature Specifications
Feature Behaviour Priority
User Registration Phone number as primary ID. OTP verification. 4–6 digit PIN. Language
preference (English/Pidgin) set at signup. KYC deferred until first withdrawal to
reduce drop-off.
P1
Virtual Account Each user receives a unique virtual bank account on signup via Paystack or
Flutterwave. Displayed in app for bank transfers. Funds deposited here go
directly to partner bank.
P1
Wallet (Two-Layer) Wallet balance = total deposited funds. Saved amount = logically allocated
portion. Available balance = wallet minus saved (computed, never stored). Full
detail in Section 5.
P1
Manual Save User taps 'Save Now', enters amount (min ■100), confirms. Deducted from
available balance, added to saved amount. Streak updated. Completed in ≤ 3
taps.
P1
Withdrawal User can withdraw available balance at any time to their registered bank account.
Requires PIN confirmation. Triggers payment provider transfer API. Balance
deducted only on provider confirmation.
P1
Savings Goals User creates named goals (e.g. Rent, School fees, Business capital) with a target
amount and optional deadline. Each goal tracks its own saved amount. Progress
shown as a percentage bar.
P1
Auto-Save User sets a daily saving amount (min ■100). System runs a scheduled job daily
at 7am WAT. If available balance is sufficient, saving is executed automatically.
User notified on success or if balance is insufficient.
P1
Streak Tracking A streak increments each day the user saves (manually or via auto-save). A
missed day resets the streak. Users are warned at 11pm if they haven't saved
today. Longest streak is recorded.
P1
Transaction History Full immutable log of all deposits, saves, unsaves, auto-saves, and withdrawals.
Shown in reverse chronological order. Each entry shows type, amount, date, and
status.
P1
AI Financial Coach Sends personalised saving nudges in English or Pidgin based on user's live data
(streak, goal progress, last save). Triggered after saves, on goal milestones, and
on streak risk. Max 2 push notifications per day.
P2
Goal Completion
Celebration
On reaching 100% of a goal, the app shows a full-screen celebration animation.
User is prompted to create a new goal or transfer funds.
P2
Agent Network Agents can fund user accounts offline. Agent onboarding includes identity
verification. All agent transactions are logged with agent ID. Fraud detection flags
unusual transaction patterns.
P3
Premium Features Advanced savings tools, detailed analytics, and extended AI coach interactions
offered as a paid tier in Phase 3.
P3
P1 = Phase 1 (MVP, weeks 1–4) · P2 = Phase 2 (Habits, weeks 5–8) · P3 = Phase 3 (Growth, weeks 9+)
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 6
Confidential · DAILI / Dailimoni · 2025
4. App Behaviour & User Flows
4.1 Onboarding Flow
Onboarding must be completable in under 2 minutes. Every screen has a single action. No optional steps until the
user is inside the app.
Screen 1 — Phone entry User enters phone number. Receives OTP via SMS. Enters OTP to verify. If
number already exists, route to login.
Screen 2 — PIN setup User sets a 4–6 digit PIN. PIN is used for withdrawals only — not for everyday
saves. Confirm PIN entered twice.
Screen 3 — First goal User picks or types one savings goal (e.g. Rent, Emergency fund). Sets a target
amount. This creates their first goal and takes them to the dashboard.
Deferred — KYC Full name and BVN/NIN collected only when user initiates their first withdrawal.
This reduces onboarding friction.
4.2 Dashboard Behaviour
The dashboard is the home screen. It updates in real time after every action.
• Total wallet balance displayed large at the top — always visible.
• Saved amount shown directly below total balance with a clear label.
• Streak counter with a flame icon. Flame grows visually as streak lengthens.
• Active goals listed below the balance, each with a progress bar and percentage.
• AI coach message card — personalised, refreshes daily or after each save.
• Prominent 'Save Now' button — always accessible without scrolling on standard screens.
• If user hasn't saved today and it is past 6pm, a gentle red banner appears at the top: 'Save today to keep your
streak alive.'
4.3 Save Flow (Critical Path)
DESIGN RULE
The save action must be completable in 3 taps or fewer. No PIN required. No confirmation modals.
Tap 1 User presses 'Save Now' button on dashboard.
Tap 2 Amount input screen appears. Default value is the user's last saved amount. User adjusts if
needed.
Tap 3 User presses 'Save'. Instant success animation plays. Streak counter increments. AI coach
message appears. Dashboard updates.
Edge case If available balance is less than ■100, button shows 'Fund your wallet first' and routes to funding
screen.
4.4 Withdrawal Flow
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 7
Confidential · DAILI / Dailimoni · 2025
Step 1 User navigates to Wallet screen and taps 'Withdraw'.
Step 2 User enters amount. System validates: amount ≤ available balance (saved funds are not
withdrawable until the user explicitly unsaves them).
Step 3 User confirms bank account details (pre-filled from profile). Enters PIN.
Step 4 System creates a pending transaction. Calls payment provider transfer API.
Step 5 On provider confirmation webhook: transaction marked complete, balance updated. User notified via
push and in-app message.
Failure If transfer fails: transaction marked failed, balance unchanged. User shown a clear error and advised
to retry.
4.5 Auto-Save Behaviour
Auto-save runs daily via a scheduled job. Users configure it once and it operates silently.
• User sets a daily amount and optionally links it to a goal.
• System executes saving at 7:00 AM WAT each day.
• If available balance ≥ daily amount: saving executes, streak updates, push notification sent.
• If available balance < daily amount: saving skipped, user notified with a prompt to fund their wallet.
• User can pause, adjust amount, or cancel auto-save at any time from the settings screen.
• Auto-save counts as a valid save for streak purposes.
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 8
Confidential · DAILI / Dailimoni · 2025
4.6 Goal-Based Saving Behaviour
• User creates a goal with a name, target amount, and optional deadline.
• Each save can be assigned to a goal. Unassigned saves go to a general savings pool.
• Goal screen shows: target, total saved, percentage complete, days remaining, and a projected completion date
based on current saving pace.
• At 50% completion: AI coach sends a milestone message.
• At 80% completion: AI coach sends an urgency nudge — 'You're nearly there. Don't slow down now.'
• At 100%: Full-screen celebration. User prompted to set a new goal or withdraw.
• User can have multiple active goals simultaneously.
• If a deadline is set and the user is behind pace, a gentle daily reminder is shown on the dashboard.
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 9
Confidential · DAILI / Dailimoni · 2025
5. Wallet & Savings Logic
The Two-Layer Model
DAILI separates the wallet into two logical layers. Both layers exist within a single partner bank account. The
distinction is purely internal — a behaviour tracking mechanism, not a separate bank account.
Layer Definition
Wallet Balance The total amount of real money deposited by the user. Funded via bank transfer to the user's
virtual account. Represents actual funds held at the partner bank.
Saved Amount The portion of the wallet balance that the user has consciously allocated as 'saved'. This is a
logical allocation, not a separate account. It creates psychological ownership.
Available Balance Computed at all times as: Wallet Balance − Saved Amount. This is what the user can withdraw or
spend. Never stored — always calculated to prevent drift.
Worked Example
User deposits ■5,000 and saves ■1,500 toward their Rent goal:
Field Value Notes
Wallet balance ■5,000 Real money in partner bank
Saved amount ■1,500 Logically allocated
Available balance ■3,500 Can be withdrawn (5,000 − 1,500)
Rent goal progress ■1,500 / ■30,000 5% complete
Critical Implementation Rules
Never store available_balance Always compute it at query time. Storing it creates drift when concurrent
updates occur.
Use database transactions Every balance update (save, unsave, withdrawal) must execute inside a DB
transaction. If any step fails, all changes roll back.
Row-level locks on saves Use SELECT FOR UPDATE on the wallet row before updating to prevent
race conditions from concurrent operations.
Immutable transaction log Transactions are never updated or deleted. Status changes create new
records. This is your audit trail.
Webhook idempotency Check provider_ref before processing any deposit webhook. Duplicate
webhooks from payment providers must be silently ignored.
Withdrawal order Never deduct balance before the payment provider confirms the transfer.
Create a pending transaction first; deduct only on success webhook.
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 10
Confidential · DAILI / Dailimoni · 2025
6. AI Financial Coach
Role & Personality
The AI coach is DAILI's core differentiator. It acts as a supportive financial mentor — not a bank assistant. It
communicates in the user's preferred language (English or Pidgin), references the user's actual data, and
celebrates small wins. It never lectures or moralises.
Coach Behaviour by Trigger
Trigger Coach Behaviour Language Frequency
After a successful save Positive reinforcement. References streak count. Short and
celebratory.
Pidgin/EN Always
Goal reaches 50% Milestone celebration. Encourages continuation. User preference Once per goal
Goal reaches 80% Urgency nudge. 'You're nearly there.' User preference Once per goal
Goal completed
(100%)
Full celebration message. Prompts new goal. User preference Once per goal
Hasn't saved today by
6pm
Streak risk alert. Non-threatening. Actionable. User preference Daily max
Re-engagement (2+
day gap)
Warm re-engagement. No guilt. Fresh start framing. User preference Once per gap
Insufficient balance for
auto-save
Explains skip. Prompts wallet funding. Simple English Per occurrence
Example Coach Messages
After save (Pidgin) "You don save ■200 today. Day 7 in a row! Your future self go thank you."
Streak risk (Pidgin) "You never save today. Even ■100 go do. No let the streak break!"
Goal at 80% (English) "You're at 80% of your Rent goal. You're almost there — don't slow down now."
Re-engagement (English) "Welcome back. Yesterday is gone. Today is a fresh start — even ■100 counts."
Goal complete (Pidgin) "Your Rent goal don complete! You did it! Time to set the next one."
RATE LIMIT
Maximum 2 push notifications per day per user. AI coach messages inside the app are unlimited. Avoid notification fatigue.
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 11
Confidential · DAILI / Dailimoni · 2025
7. Notifications & Nudge System
Notification Rules
✓ Maximum 2 push notifications per day per user.
✓ All notifications are actionable — they deep-link to the relevant screen.
✓ Users can adjust notification preferences in app settings.
✓ No notifications between 10pm and 7am WAT.
✓ Transactional notifications (deposit confirmed, withdrawal sent) are always sent regardless of preference
settings.
Notification Schedule
Time Trigger Message Type
7:00 AM WAT Auto-save executed You saved ■[amount] automatically today. Streak: [n] days. Transactional
7:00 AM WAT Auto-save skipped Auto-save skipped today — your wallet needs funding. Transactional
6:00 PM WAT Streak at risk You haven't saved today. Save now to keep your [n]-day streak. Behavioural
11:00 PM WAT Streak broken check Sent only if streak > 3 and user hasn't saved. Last chance
message.
Behavioural
On event Goal milestone (50%,
80%, 100%)
Milestone message personalised by AI coach. Celebratory
On event Deposit confirmed ■[amount] received. Your wallet is ready. Transactional
On event Withdrawal sent ■[amount] is on its way to your account. Transactional
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 12
Confidential · DAILI / Dailimoni · 2025
8. Trust, Transparency & Security
Trust Principles
Fund visibility The dashboard always shows where funds are held: 'Your money is safe at
[Partner Bank].'
No hidden charges All fees are shown before any transaction is confirmed. Zero surprise
deductions.
Instant feedback Every action — save, deposit, withdrawal — produces an immediate in-app
response. No silent operations.
Plain language No financial jargon anywhere in the interface. Every label is tested against the
reading level of a first-time user.
Audit trail Users can view a full history of every transaction ever made in their account.
Security Behaviour
PIN Required for withdrawals only. Never stored in plain text — hashed with
bcrypt. Wrong PIN 5 times = 15-minute account lock.
OTP SMS OTP expires after 5 minutes. Max 3 OTP requests per hour per number
to prevent abuse.
Session tokens JWT tokens with 30-day expiry on mobile. Refresh token rotation on each
request.
Webhook validation All payment provider webhooks verified via HMAC signature before
processing.
KYC BVN/NIN collected at first withdrawal. Stored encrypted. Required by CBN
regulations.
Agent fraud prevention Unusual agent transaction patterns (multiple accounts, large amounts)
flagged for manual review.
DAILI (Dailimoni) — Product Specification & App Behaviour Guide Page 13
Confidential · DAILI / Dailimoni · 2025
9. Revenue Model
Revenue Stream Description Phase
Transaction fees Small percentage fee on withdrawals. Shown transparently before confirmation. No
fee on saves or deposits.
Phase 1
Float income Funds held at partner bank generate float income. DAILI receives a portion of interest
earned on aggregate deposits.
Phase 1
Agent commissions Agents earn a small commission per transaction. DAILI earns a margin on
agent-facilitated deposits.
Phase 3
Premium tier Advanced savings analytics, unlimited AI coach conversations, custom goal
categories. Monthly subscription.
Phase 3
10. Success Metrics
Metric Definition & Target Cadence
Daily Active Savers Number of unique users who complete a save action on a given day. Primary
health metric.
Daily
Saving Consistency Rate % of users who save on 5 or more of the last 7 days. Target: >40% of active
users.
Weekly
Average Streak Length Mean streak length across all active users. Target: >5 days within 3 months of
launch.
Weekly
Goal Completion Rate % of goals created that reach 100%. Target: >25% of all goals created. Monthly
D7 / D30 Retention % of users who are still active 7 and 30 days after signup. Target: D7 > 50%,
D30 > 30%.
Monthly
Average Savings Per User Mean total saved amount across active users. Indicates platform depth. Monthly
Auto-Save Activation Rate % of active users who have enabled auto-save. Target: >35% in Phase 2. Weekly
"Build DAILI not as a banking app, but as a daily habit-forming system that uses money as the
tool."
