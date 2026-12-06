# Go-Live Checklist — Payments

Run through this in order before accepting real money — and re-run the relevant
section after any payments change. The deploy target is **Netlify**
(`netlify.toml`, `@netlify/plugin-nextjs`); anywhere an older version of this
doc said Vercel, it meant the Netlify UI.

---

## 1. Stripe keys

**Rule: live keys live ONLY in Netlify's production environment. Local
`.env.local` carries TEST keys (`sk_test_…` / `pk_test_…`), always.**

A live secret key in `.env.local` means every local `next dev` session can mint
real PaymentIntents, and the smoke test below would charge real cards. If a
live key has ever sat in a local file, rotate it (Stripe Dashboard →
Developers → API keys → Roll key) and re-enter it in Netlify only.

### Local (`.env.local`, gitignored)
```
STRIPE_SECRET_KEY=sk_test_…
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…
STRIPE_WEBHOOK_SECRET=whsec_…   # the one `stripe listen` prints, see §2
```

### Netlify
Site → **Site configuration → Environment variables** (Production scope):
- `STRIPE_SECRET_KEY` = sk_live_…
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` = pk_live_…
- `STRIPE_WEBHOOK_SECRET` = whsec_… (from §2)
- `OPERATIONS_EMAIL` = comma-separated ops recipients
- `CRON_SECRET` = the shared secret the scheduled functions send (as an
  `Authorization: Bearer` header) to `/api/abandoned-cart`, `/api/dayof`,
  `/api/review-requests`

Redeploy after changing env vars — Netlify functions read them at deploy time.

---

## 2. Stripe webhook

Endpoint is wired at **`/api/webhooks/stripe`**
([app/api/webhooks/stripe/route.ts](app/api/webhooks/stripe/route.ts)). Register it in Stripe:

1. **Stripe Dashboard → Developers → Webhooks → Add endpoint.**
2. URL: `https://mapltours.com/api/webhooks/stripe`
3. Events to send — all FOUR:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `payment_intent.canceled`
   - `charge.refunded` — **without this, a refund issued from the Stripe
     Dashboard never reaches the database**: the booking stays `paid`, the
     guest stays on the driver's schedule, and gift-share credits are never
     returned. The handler for it already ships; it just needs the
     subscription.
4. Copy the **Signing secret** (`whsec_…`) → `STRIPE_WEBHOOK_SECRET` in
   Netlify.
5. **Send test webhook** → `payment_intent.succeeded` → Netlify function logs
   (Site → Logs → Functions) should show `received: true`.
6. **Verify the refund path end to end**: make a test-mode charge, refund it
   from the Dashboard, and confirm the booking row flips to `refunded`.

### Local testing
```
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```
`stripe listen` prints a local `whsec_…` for `.env.local`.

### Safety net
The hourly abandoned-cart sweep also acts as a reconciliation alarm: any
booking whose PaymentIntent has **succeeded** while the row still says
`pending` (a missed/misconfigured webhook) triggers an "ACTION NEEDED" ops
email, repeating hourly until the row is healed. Heal by re-sending the event
from Stripe (Webhooks → endpoint → event → Resend).

---

## 3. Supabase migrations

Apply everything under [supabase/migrations](supabase/migrations) in numeric
order — `supabase db push`, or paste files into the SQL editor. All are
idempotent. The checkout APIs query a schema-health view and short-circuit
with a 503 if the core payment migrations are missing.

The payments-critical set:

| Migration | What it adds | Required by |
|---|---|---|
| 005 | booking status columns, `cart_hash`, unique index on `stripe_payment_id` | tour checkout |
| 006 | `booking_type`, transfer item columns | transfer checkout |
| 007 | unique partial pending index + `bookings_schema_health` view | concurrency safety + schema guard |
| 008 | `recovery_email_sent_at` + recovery columns | §2 safety-net sweep — `/api/abandoned-cart` 500s without it, so the reconciliation alarm never runs |
| 010, 023 | `attribution`, `pickup_time` | needed for the verify below to read all-true |
| 015–017 | refund quotes, cancellation emails, admin refund approval | refund flow |
| 018–019 | gift cards + gift refund split | gift purchases |
| 020 | `booking_items.line_total` | tour checkout item insert — hard 500 ("Could not persist cart items") without it, and **NOT checked by `bookings_schema_health`** |
| 025 | `replace_booking_items` RPC | atomic item replacement (degrades to a logged fallback, but the fallback still needs 020) |
| 028 | `waiver_accepted_at` + view refresh | waiver stamping (optional-write: deploys before it degrade gracefully). **Applied in production; never re-run it** (see below) |

**Do not re-run migration 028.** It recreates `bookings_schema_health` with 7
columns, but 031 and 032 have since added `has_coupon` and
`has_shared_coupons`, so production's view has 9. `create or replace view`
cannot drop columns, so a re-run errors. Any later change to the view starts
from 032's definition.

**Verify:**
```sql
select * from public.bookings_schema_health;
```
Every column must read `true`: 9 of them in production today, from
`has_booking_type` through `has_waiver` (028), `has_coupon` (031) and
`has_shared_coupons` (032).

The view does **not** verify `booking_items.line_total` (020) or the recovery
columns (008) — confirm those two directly:
```sql
select line_total from public.booking_items limit 0;
select recovery_email_sent_at from public.bookings limit 0;
```
(Both statements error if the column is missing, and return silently if not.)

---

## 4. Email

Resend via `RESEND_API_KEY` and [lib/email/send.ts](lib/email/send.ts). Templates:

- [emails/BookingConfirmed.tsx](emails/BookingConfirmed.tsx) — traveler voucher (webhook)
- [emails/TransferConfirmed.tsx](emails/TransferConfirmed.tsx) — transfer voucher (webhook)
- [emails/OperatorBookingAlert.tsx](emails/OperatorBookingAlert.tsx) — internal ops alert
- [emails/OpsAlert.tsx](emails/OpsAlert.tsx) — automated incident alerts (paid-but-pending
  reconciliation, gift-covered email failures)

Env vars: `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_SUPPORT`, `OPERATIONS_EMAIL`.
Verify the sending domain (SPF, DKIM, DMARC) in Resend → **Domains**.

---

## 5. Smoke-test end to end

**In TEST mode, locally** (never with live keys — see §1):

1. `npm run dev` + `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.
2. Add 2 experiences to the cart → `/checkout`.
3. Step 1: date, travelers, contact fields, **tick the waiver** → continue.
   (The server refuses a tour checkout only when `waiverAccepted` is sent
   and is not `true`. The one-page quiet save leaves the field out on
   purpose, so the pending row can exist before the tick; Pay sends `true`.)
4. Supabase table editor: a `bookings` row appears with `status='pending'`.
   Post-028, `waiver_accepted_at` is set once the request carrying
   `waiverAccepted: true` (Pay) has reached the server.
5. Step 2: pay with `4242 4242 4242 4242`, `12/30`, `123`.
6. After confirmation:
   - `bookings.status` → `paid`, `paid_at` set; `booking_items` rows present
   - traveler + ops emails arrive (Resend logs)
   - `/checkout/confirm?payment_intent=…` renders the success view
7. **3DS:** `4000 0025 0000 3155` → complete the challenge → confirm page.
8. **Decline:** `4000 0000 0000 0002` → payment fails, row → `failed`, no email.
9. **Double-click:** two fast submits → exactly one `bookings` row (unique
   pending index + per-row idempotency key).
10. **Refund:** Dashboard-refund the test charge → row → `refunded` (needs the
    `charge.refunded` subscription from §2).
11. **Transfers:** repeat 2–6 via `/transfers` → `/transfers/checkout`.

---

## 6. Post-go-live monitoring

- Stripe Dashboard → **Payments** — watch the first live transactions.
- Stripe Dashboard → **Webhooks** — delivery success rate; investigate any 4xx/5xx.
- Resend → **Logs** — confirmation delivery.
- Supabase `bookings` — rows stuck in `pending` > 30 min (the hourly sweep
  emails ops automatically if any of them are actually PAID).
- Netlify → **Logs → Functions** — filter `/api/webhooks/stripe`,
  `/api/checkout`, and the three scheduled functions (`abandoned-cart-cron`,
  `dayof-cron`, `review-request-cron`).

---

## 7. Outstanding items (not blockers, but worth scheduling)

- **Jamaica GCT (15%)** — confirm with the accountant whether GCT is owed on
  tours sold via the platform. Nothing collects tax today.
- **Consent banner** — DNT/GPC signals are honoured (no trackers load for
  those visitors), but there is no consent-mode banner. If EU/UK traffic
  becomes material, add one; Hotjar is the sharpest edge.
- **Capacity model** — nothing caps bookings per date beyond the per-day hour
  limit; a busy date can still over-commit the single-driver fleet. Needs an
  owner decision on real capacity before building.
- **Rate limiting** — the in-process IP throttle on checkout resets per
  function instance. Durable limiting (Upstash or similar) if abuse appears.
- **Stripe Connect** — for automatic split payouts to operators; manual
  Remitly payouts are fine at current volume.

---

## 8. Agent payments (`book_and_pay_transfer`, Stripe Shared Payment Tokens)

The connector's paying tool stays unlisted until `AGENT_PAYMENTS_ENABLED=1`. Before setting it:

1. **Stripe Dashboard (owner):** create the account's **Stripe profile** (agents grant tokens to it) and accept the **Agentic Commerce Seller Services (Preview)** terms. SPT sellers must be in the US, Canada or listed European countries; this account is Canadian.
2. **Test mode, locally** (test keys only, see section 1): run the dev server with `AGENT_PAYMENTS_ENABLED=1`, grant a token with Stripe's test helper and call the tool through the MCP endpoint:
   ```
   curl https://api.stripe.com/v1/test_helpers/shared_payment/granted_tokens \
     -u "sk_test_...:" -H "Stripe-Version: 2026-04-22.preview" \
     -d payment_method=pm_card_visa -d "usage_limits[currency]=usd" \
     -d "usage_limits[max_amount]=19900" -d "usage_limits[expires_at]=<now+3600>"
   ```
   Then `book_and_pay_transfer` with that `spt_...`, `approved_total_usd` equal to the quote and an `@example.com` guest. Expect `status: paid`, the row `paid` after the webhook (`stripe listen`), the TransferConfirmed email, and the attribution `ai_agent / connector`. Repeat with `pm_card_chargeDeclined` (expect `payment_declined`, nothing charged) and `pm_card_threeDSecure2Required` (expect `needs_authentication` with a link). Remove the rows afterwards.
3. **Live, once:** with the owner's own Link account, `npx @stripe/link-cli spend-request create --credential-type shared_payment_token --network-id <profile id> --amount <fare in cents> --request-approval`, book a real ride, then refund it from the Dashboard and confirm the row flips to `refunded`.
4. **Update the words first.** `/connect` (app/connect, components/connect) promises, while payments are off, that every tool is read-only, that the connector never charges and that names, emails and phones never pass through it; mcp/server.json and the Muse submission say it does not accept payments. Reword those for the paying tool (and switch the Muse listing to "accepts payments") in the same release.
5. Set `AGENT_PAYMENTS_ENABLED=1` on Netlify and redeploy. `tools/list` on `/mcp?via=muse` now shows the tool; `?via=claude` and `?via=chatgpt` never do.

---

## 9. Tour rate cards (`/admin/tour-rates`, migration 037)

Collin's rate for every tour is edited at `/admin/tour-rates` and published
by a deploy (how it flows: the header of `lib/tour-rates.ts`). Three pieces,
in this order:

1. **Apply migration 037 BEFORE the first deploy that carries the prebuild.**
   `scripts/snapshot-tour-rates.mjs` runs before every `next build` and, on
   Netlify, must read `public.tour_rate_cards` or it fails the build (on
   purpose: a deploy that cannot read the saved cards must not publish the
   defaults over them). Apply with
   `node --env-file=.env.local scripts/apply-migrations.mjs 037_tour_rate_cards.sql`,
   then confirm:
   ```sql
   select table_name from information_schema.tables
   where table_schema = 'public' and table_name in ('tour_rate_cards', 'tour_rate_changes');
   select routine_name from information_schema.routines
   where routine_schema = 'public' and routine_name in ('save_tour_rate_card', 'reset_tour_rate_card');
   ```
   Both return two rows. RLS is on and anon/authenticated are revoked; only
   the service role (the admin route and the build) touches them.
2. **Create a Netlify build hook** for the `mapltours` site on branch `main`
   and set its URL as `NETLIFY_RATES_BUILD_HOOK` (Functions scope). A save
   POSTs to it with `trigger_title=Tour rates: <tour>`; the new price is
   live about 3 minutes later. Without it a save is stored and reaches the
   site with the next ordinary deploy (the desk says so).
3. **Verify:** `/admin/tour-rates` signed out shows the sign-in prompt, and
   `curl -X POST https://mapltours.com/api/admin/tour-rates` answers 401.

A saved card that does not validate throws while the catalog loads, which
fails that deploy and leaves the live one in place. To undo a change, use
"Restore the old rate" in the desk's history (it goes through the same
review), or "Back to the default".

## 10. Payouts by Wise, before each trip (built Nov 15 2026, changed Nov 18 2026, LIVE Nov 19 2026)

The daily job (`app/api/payouts`, `netlify/functions/driver-payouts-cron.mjs`)
pays, from the Wise US-dollar balance, every ride half and every tour whose
send day has come, so the money is in the account the day before the trip (on
the day when the banks are shut the day before; the Friday for a Sunday trip):
Wise takes two business days, so it goes two business days before that day
(owner, Nov 21 2026: "we want the transfer to arrive either the day of or day
before"). How it decides and what
it does when something fails: the headers of `lib/payouts/plan.ts` and
`lib/payouts/run.ts`. It is inert until `WISE_PAYOUTS_ENABLED=1`: the cron does
not even call the route, and the route only dry-runs.

**Decisions before launch (the owner's):**
- Collin's answers: his home address (Wise requires it for a US account), that
  two business days ahead is early enough, whether rides his drivers drive are
  paid to him (one payment) or to each driver, whether tours go to the same
  account, and what his receiving account charges him per incoming payment and to withdraw.
- A US$5 test payment by hand in Wise to his receiving account, and his word
  that it arrived, before the job sends anything.
- Ride fares still carry the Remitly cover and Stripe's 2% conversion
  (`REMITLY_FLAT`, `REMITLY_FX`, `CARD_RATE` in `lib/airport-transfers.ts`).
  Stripe has paid out in US dollars since Nov 18 2026; change them only on the
  owner's word. Tour prices dropped both on Nov 19 2026, on his word, keeping
  MAPL's profit (CLAUDE.md, "Tour prices without the old fees").

**Order:**
1. **Rotate the token.** The one created Nov 15 2026 (named "MAPL Tours Jamaia"
   in Wise) was shared in a chat. Delete it in Wise (API tokens), create a new
   full-access one, and put it only in Netlify as `WISE_API_TOKEN` (and
   `.env.local`).
2. **Wise account.** No payment-approval rule on the business account (Wise
   refuses API transfers when approvals are on). The USD balance is filled by
   Stripe's USD payouts (since Nov 18 2026). Stripe holds each payment 3 days,
   so a trip booked close to its day is paid before its own money arrives:
   keep a cushion in the balance. A payment the balance cannot cover sends
   nothing and emails the inbox.
3. **Recipients.** Add Collin in Wise's own app (Recipients, Add recipient, US
   dollars, a bank account in the United States: the routing and account
   numbers of his US receiving account, checking, his name as that account
   shows it, his home address), so his bank details never pass through our
   code. `node scripts/wise-recipients.mjs` prints the ids. Set
   `WISE_PAYOUT_RECIPIENTS` to the names exactly as bookings store them
   (`driver_name`), every name that is paid to his account on his id:
   `{"Collin": <id>}`, plus his drivers' names on the same id if he is paid for
   their rides. A name not listed is reported, never paid. Set
   `WISE_TOUR_PAYEE=Collin` for tours to be paid to him.
4. **Migration 038.** `node --env-file=.env.local scripts/apply-migrations.mjs 038_driver_payouts.sql`,
   then confirm:
   ```sql
   select table_name from information_schema.tables
   where table_schema = 'public' and table_name in ('driver_payouts', 'driver_payout_items');
   select routine_name from information_schema.routines
   where routine_schema = 'public' and routine_name = 'claim_driver_payout';
   ```
   Two rows, then one. (Checked Nov 18 2026 in PGlite: applies twice cleanly; a
   ride half and a tour in one claim; a claim is all or nothing; a part can sit
   in one live item only; items must add up; only the service role may call it.)
5. **The start day.** `PAYOUT_FROM=YYYY-MM-DD`, the first ride or tour day the
   job pays. Nothing before it is ever paid; a live run will not start without
   it. Choose the first day whose rides nobody has paid by hand, and make sure
   every hand payment before then is ticked in the console.
6. **Netlify env** (Functions scope): `WISE_API_TOKEN`, `WISE_PROFILE_ID=154050700`,
   `WISE_PAYOUT_RECIPIENTS`, `WISE_TOUR_PAYEE`, `PAYOUT_FROM`, optionally
   `WISE_BALANCE_ID`, `PAYOUT_TRANSIT_BUSINESS_DAYS` and the limits. Leave
   `WISE_PAYOUTS_ENABLED` unset. Deploy.
7. **Read a dry run** and compare it with the dispatch console, line by line:
   `curl -H "Authorization: Bearer $CRON_SECRET" https://mapltours.com/api/payouts?dry=1`
8. **Webhook.** `node scripts/wise-webhook-subscribe.mjs --yes`, or create it in
   Wise's web settings if the API refuses the personal token: event
   `transfers#state-change`, URL `https://mapltours.com/api/webhooks/wise`.
9. **Switch on:** `WISE_PAYOUTS_ENABLED=1`, redeploy. The 14:30 UTC run each
   day pays what is due. From then on, do not pay rides or tours by hand to an
   account the job pays: the job stamps the console's pay steps itself, and a
   hand stamp makes it skip that part (it then reports it as paid by hand).
   A tour has no pay step in the console; paying one by hand would be paid
   again.

**Resolving a held payout** (`needs_review` or `returned`; the email names it):
look at the transfer in Wise first. Then, for one that was in fact paid:
`update driver_payouts set status = 'funded', resolved_at = now() where id = '<id>';`
for one that was not:
`update driver_payouts set status = 'failed', resolved_at = now() where id = '<id>'; update driver_payout_items set active = false where payout_id = '<id>';`
(its trips are paid on the next run). For a `returned` payout, fix the details
in Wise, then `update driver_payouts set resolved_at = now() where id = '<id>';`.

---

## 11. Referral program (`/referrals`, `/admin/referrals`, migration 045; deployed Nov 26 2026, payouts on the same day)

Partners (villa managers, guesthouses) are invited by email from the admin
desk, sign in at `/referrals`, make up to 7 codes (5% off for their guests),
and are paid their rate (3%) of what each guest paid, every Monday, into their
own Wise US-dollar account. How it works and what it refuses: CLAUDE.md,
"Referral program". Migration 045 was applied and the program deployed on
Nov 26 2026, and payouts were switched on the same day on the owner's word
(`REFERRAL_PAYOUTS_ENABLED=1`, production context only).

**Decisions before launch (the owner's; both approved Nov 26 2026, "Approve as written"):**
- Approve the referral terms: `lib/referrals/terms.ts`, shown on the page
  before a partner sets up, and accepted as version `TERMS_VERSION`. Bump the
  version if the words change after anyone has accepted them.
- Approve the Privacy Policy wording (in the Nov 26 2026 report). The privacy
  page changes only on the owner's word, in the same release that switches the
  program on.

**Order:**
1. **Rotate the Wise token** if §10 has not yet: the referral routes use the
   same `WISE_API_TOKEN`, and setting up a partner creates a Wise recipient
   with it.
2. **Migration 045** (done Nov 26 2026, checked as below). `node --env-file=.env.local scripts/apply-migrations.mjs 045_referrals.sql`,
   then confirm:
   ```sql
   select table_name from information_schema.tables where table_schema = 'public'
     and table_name in ('referrers', 'referral_earnings', 'referral_payouts', 'referral_payout_items', 'referral_events');
   select column_name from information_schema.columns where table_schema = 'public' and table_name = 'coupons'
     and column_name in ('referrer_id', 'referral_hold', 'retired_at');
   select routine_name from information_schema.routines where routine_schema = 'public'
     and routine_name in ('referral_earning_from_redemption', 'accept_referral_terms', 'create_referral_code', 'set_referral_code_status',
       'set_referrer_status', 'save_referrer_payout_account', 'set_referral_earning_void', 'claim_referral_payout');
   select tgname from pg_trigger where tgname = 'coupon_redemptions_referral_earning';
   ```
   Five rows, three, eight, one. (Checked Nov 26 2026 in PGlite 0.2.17: applies
   twice cleanly, 95 checks of its rules.)
3. **Deploy** (done Nov 26 2026) the main site with `REFERRAL_PAYOUTS_ENABLED` unset. Nothing
   changes for guests: a referral code is an ordinary coupon to both checkouts.
4. **Read the invitation.** On `/admin/referrals`, Invite someone, Preview the
   email, then Send a test to contact@mapltours.com. A test writes nothing.
5. **The first partner.** Invite them; they sign in, agree to the terms, add
   their Wise account and make a code. Their Wise account is the first real use
   of `POST /v1/accounts` (and of switching a recipient off): check the new
   recipient in Wise, Recipients, and that the page shows the account's last
   four digits.
6. **Read a dry run** before the first Monday a partner is paid (payouts are on, so that Monday pays by itself):
   `curl -H "Authorization: Bearer $CRON_SECRET" "https://mapltours.com/api/referrals/payouts?dry=1"`
7. **Switch on** (done Nov 26 2026, before any partner existed; the dry run planned nothing): `REFERRAL_PAYOUTS_ENABLED=1` in the production context only, redeploy (functions read env
   at deploy). The 14:45 UTC run each day pays on Mondays and catches up a
   missed Monday the next day. Keep enough US dollars in the Wise balance for a
   Monday: a payout the balance cannot cover sends nothing and says so.

**Resolving a held referral payout** is done on the desk, not in SQL: open the
referrer, Payouts, "I have checked it in Wise", then It was paid or It was not
paid. The answer is checked with Wise before it is saved; a transfer still
waiting for our money is cancelled first. A payout whose money came back is
marked resolved once the partner has fixed their account on their page.

**Stripe's payouts to Wise:** keep Stripe's daily schedule. Each charge
becomes payable three days after it is made (Stripe's delay for this account),
and daily is the fastest it can reach Wise.

---

## Fast reference — env vars

| Var | Scope | Purpose |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | server | Stripe API (test locally, live only in Netlify) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | client | Stripe Payment Element |
| `STRIPE_WEBHOOK_SECRET` | server | signature verification on `/api/webhooks/stripe` |
| `CRON_SECRET` | server | auth for the three cron-called endpoints (sent as a Bearer header) |
| `RESEND_API_KEY` | server | email dispatch |
| `EMAIL_FROM` | server | from-address on outbound |
| `EMAIL_SUPPORT` | server | reply-to fallback |
| `OPERATIONS_EMAIL` | server | ops alert recipients (comma-separated) |
| `NEXT_PUBLIC_SUPABASE_URL` | both | Supabase client |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client | Supabase anon |
| `SUPABASE_SERVICE_ROLE_KEY` | server | bookings writes from routes + webhook |
| `SUPABASE_WEBHOOK_SECRET` | server | Supabase → Next webhooks (video rewards) |
| `NEXT_PUBLIC_SITE_URL` | both | canonical URLs in emails / OG tags |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | server | ops calendar sync (paid bookings → "MAPL Bookings" Google Calendar) |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | server | ops calendar sync — PEM with `\n` escapes, double-quoted |
| `GOOGLE_BOOKINGS_CALENDAR_ID` | server | ops calendar sync — the shared calendar's id |
| `GOOGLE_DRIVE_CLIPS_FOLDER_ID` | server | optional override of the Drive folder guest clips archive into (same service account; share the folder with it as Editor) |
| `TIKTOK_CLIENT_KEY` | server | TikTok Login Kit (guest account linking); absent = flow dormant |
| `TIKTOK_CLIENT_SECRET` | server | TikTok Login Kit client secret |
| `TIKTOK_REDIRECT_URI` | server | must exactly match the URI registered with TikTok |
| `NEXT_PUBLIC_TIKTOK_ENABLED` | client | `1` shows the Connect TikTok button on the profile page |
| `NETLIFY_RATES_BUILD_HOOK` | server | build hook a tour-rate save calls to publish (§9); unset = saves wait for the next deploy |
| `WISE_API_TOKEN` | server | Wise Business personal API token for driver payouts (§10); secret |
| `WISE_PROFILE_ID` | server | Wise business profile id (MAPL TECH INC.: 154050700) |
| `WISE_ENV` | server | `production` (default) or `sandbox` |
| `WISE_PAYOUT_RECIPIENTS` | server | JSON, name as bookings store it to Wise recipient id; names on one id share a payment |
| `WISE_PAYOUT_DEFAULT_PAYEE` | server | Optional: a name in `WISE_PAYOUT_RECIPIENTS` paid for any ride whose driver is not listed (Collin since Dec 6 2026). Unset: such a ride is held and reported |
| `WISE_TOUR_PAYEE` | server | the name tours are paid to (one of the names above); unset, tours are reported, never paid |
| `PAYOUT_FROM` | server | required to pay: `YYYY-MM-DD`, the first ride or tour day the job pays |
| `WISE_BALANCE_ID` | server | optional: the USD balance to pay from |
| `WISE_PAYOUTS_ENABLED` | server | exactly `1` to pay; anything else keeps payouts off |
| `PAYOUT_TRANSIT_BUSINESS_DAYS` | server | optional: business days Wise takes to put a payment in the account (default 2); each part goes that many business days before the day it should arrive. Production is 0 since Nov 23 2026: payments to Collin's own Wise account land in seconds. The old `PAYOUT_LEAD_BUSINESS_DAYS` is refused if set |
| `PAYOUT_MAX_PAYEE_USD` / `PAYOUT_MAX_RUN_USD` / `PAYOUT_MAX_FEE_USD` | server | optional limits (defaults 3000 / 6000 / 40) |
| `REFERRAL_PAYOUTS_ENABLED` | server | exactly `1` to pay referral commissions (§11), production context only; anything else, the daily cron does nothing and the route only plans. On since Nov 26 2026 |
| `REFERRAL_MAX_PAYEE_USD` / `REFERRAL_MAX_RUN_USD` | server | optional referral payout limits (defaults 1500 / 3000) |

Calendar sync setup (already done once, recorded here for rebuilds): Calendar
API enabled on the `mapl-tours` Google Cloud project; the service account
created the "MAPL Bookings" calendar (`America/Jamaica`) and shared it with
`contact@mapltours.com` as owner. The Stripe webhook inserts events on
payment success and removes them on refund; all three vars unset simply
disables the sync — it never blocks a payment.
