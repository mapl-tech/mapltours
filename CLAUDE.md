# MAPL Tours — Claude Code Project Bible

> Build an experiential travel platform focused on Jamaica. Users discover experiences through vertical video reels (like YouTube Shorts), build an itinerary by tapping "+", and check out like Shopify. The aesthetic blends Snapchat's social dark UI with TikTok's reel format and Wander.com's travel polish.

---

## Stack

- **Framework**: Next.js 14 (App Router, TypeScript)
- **Styling**: Tailwind CSS + CSS custom properties (design tokens in `globals.css`)
- **State**: Zustand with `persist` middleware (localStorage cart)
- **Fonts**: `next/font/google` — `Syne` (700, 800) for headings/prices, `DM_Sans` (300–600) for all UI
- **Animation**: Framer Motion for page transitions and cart slide-ins; CSS keyframes for micro-interactions
- **Icons**: No icon library — use emoji and Unicode symbols throughout
- **Payments**: Stripe PaymentIntents + Payment Element — **LIVE, real charges**. Server-priced checkout (`app/api/checkout`, `app/api/transfers/checkout`, `app/api/gifts/checkout` — gift-card purchases mint live PaymentIntents too), fulfillment via the Stripe webhook (`app/api/webhooks/stripe`), Supabase `bookings` as ground truth. Anything touching these paths moves real money — see GO-LIVE.md before changing them.

---

## Project Structure

```
mapl-tours/
├── app/
│   ├── layout.tsx            # Root layout: fonts, metadata, LeftNav wraps all pages
│   ├── globals.css           # Design tokens + utility classes
│   ├── page.tsx              # / → FeedView + ItineraryPanel
│   ├── explore/page.tsx      # /explore → ExploreView + ItineraryPanel
│   ├── checkout/page.tsx     # /checkout → CheckoutView (no panel)
│   └── profile/page.tsx      # /profile → ProfileView
├── components/
│   ├── LeftNav.tsx           # Snapchat-style 66px vertical nav with cart badge
│   ├── FeedView.tsx          # scroll-snap container, scroll tracking
│   ├── ReelCard.tsx          # Individual reel: gradient bg, overlays, action buttons
│   ├── ExploreView.tsx       # Search + category/parish filters + 2-col grid
│   ├── ItineraryPanel.tsx    # 300px right drawer, renders null when cart empty
│   ├── ProfileView.tsx       # User stats, saved creators, past trips
│   └── checkout/
│       └── CheckoutView.tsx  # 2-step: DetailsStep → Stripe Payment Element; confirm lives at /checkout/confirm
├── lib/
│   ├── experiences.ts        # All Jamaica experience data + types + CATEGORY_COLORS
│   └── cart.ts               # Zustand store
└── public/
    └── og-image.png
```

---

## Design System

### Aesthetic Direction
**Dark Immersive Premium** — feels like opening Netflix at midnight, but for Jamaican adventures. Every gradient should make you want to book a flight. Rooted in Jamaican culture, not a resort brochure. Editorial, cinematic, social-native.

### Typography Rules
- **Headings, prices, logo**: `font-family: var(--font-syne)` — weight 700 or 800 only
- **All other text**: `font-family: var(--font-dm-sans)` — weight 300–600
- **Never**: Arial, Inter, system-ui, Roboto

### CSS Custom Properties (globals.css)

```css
:root {
  --bg:            #08080A;
  --nav-bg:        #0F0F12;
  --card-bg:       #141418;
  --card-hover:    #1C1C22;
  --border:        rgba(255, 179, 0, 0.12);
  --border-subtle: rgba(255, 255, 255, 0.08);
  --gold:          #FFB300;
  --gold-dim:      rgba(255, 179, 0, 0.15);
  --green:         #00A550;
  --green-dim:     rgba(0, 165, 80, 0.15);
  --caribbean:     #006994;
  --coral:         #FF5A36;
  --text-primary:  #FFFFFF;
  --text-secondary:rgba(255, 255, 255, 0.60);
  --text-muted:    rgba(255, 255, 255, 0.35);
}
```

### Category Colors

```ts
export const CATEGORY_COLORS: Record<ExperienceCategory, string> = {
  Adventure: '#FF5A36',
  Nature:    '#00A550',
  Music:     '#FFB300',
  Food:      '#FF7A3D',
  Culture:   '#8B5CF6',
  Water:     '#006994',
}
```

### Destination Gradients (170deg, 3 stops)

```ts
"Negril (Cliff/Sunset)":  "linear-gradient(170deg, #003B5C 0%, #006994 52%, #00B4D8 100%)"
"Blue Mountains":         "linear-gradient(170deg, #0D2B1B 0%, #1B5E3B 52%, #7B9E3B 100%)"
"Kingston (Music)":       "linear-gradient(170deg, #1A0A00 0%, #4B2A00 52%, #FFB300 100%)"
"Boston Bay (Jerk)":      "linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)"
"Ocho Rios":              "linear-gradient(170deg, #003D2E 0%, #006B52 52%, #00A878 100%)"
"Nine Mile (Marley)":     "linear-gradient(170deg, #1A2A00 0%, #3A5A00 52%, #7B9B1A 100%)"
"Treasure Beach":         "linear-gradient(170deg, #2B1500 0%, #7B4500 52%, #D4921A 100%)"
"Port Antonio":           "linear-gradient(170deg, #0A2B0A 0%, #1A5B1A 52%, #2B8B5B 100%)"
"Negril (Snorkel)":       "linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)"
"Kingston (Food)":        "linear-gradient(170deg, #2B0A1A 0%, #6B1A3A 52%, #C4455A 100%)"
```

### Required CSS Classes in globals.css

```css
/* Feed */
.feed-container {
  overflow-y: scroll;
  scroll-snap-type: y mandatory;
  scrollbar-width: none;
  height: 100dvh;
}
.reel-card {
  scroll-snap-align: start;
  scroll-snap-stop: always;
  height: 100dvh;
  position: relative;
  overflow: hidden;
}

/* Buttons */
.btn-primary { background: var(--gold); color: #000; font-weight: 700; border-radius: 9999px; border: none; cursor: pointer; transition: all 0.2s ease; font-family: var(--font-dm-sans); }
.btn-primary:hover { filter: brightness(1.08); transform: scale(1.02); }
.btn-primary:active { transform: scale(0.97); }

.btn-ghost { background: rgba(255,255,255,0.08); color: rgba(255,255,255,0.75); border-radius: 9999px; border: 1px solid rgba(255,255,255,0.12); cursor: pointer; transition: all 0.2s ease; }
.btn-ghost:hover { background: rgba(255,255,255,0.14); color: white; }

/* Inputs */
.field-input { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.10); border-radius: 10px; padding: 12px 14px; color: white; font-size: 14px; outline: none; transition: border-color 0.2s ease; font-family: var(--font-dm-sans); }
.field-input:focus { border-color: var(--gold); }
.field-input::placeholder { color: var(--text-muted); }

/* Story segments */
.story-segment { flex: 1; height: 2.5px; border-radius: 2px; background: rgba(255,255,255,0.28); transition: background 0.4s ease; }
.story-segment.active { background: white; }

/* Tags */
.tag { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 20px; background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.12); color: rgba(255,255,255,0.8); font-size: 11px; font-weight: 500; white-space: nowrap; }

/* Surface card */
.surface-card { background: var(--card-bg); border: 1px solid var(--border-subtle); border-radius: 16px; }

/* Horizontal scroll row */
.scroll-x { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }

/* Animations */
@keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes slideInRight { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: translateX(0); } }
@keyframes heartPop { 0% { transform: scale(1); } 40% { transform: scale(1.5); } 100% { transform: scale(1); } }
@keyframes ringPulse { 0% { box-shadow: 0 0 0 0 rgba(255,179,0,0.5); } 70% { box-shadow: 0 0 0 12px rgba(255,179,0,0); } 100% { box-shadow: 0 0 0 0 rgba(255,179,0,0); } }

.animate-fade-up { animation: fadeUp 0.4s ease forwards; }
.animate-slide-right { animation: slideInRight 0.35s ease forwards; }
.animate-heart-pop { animation: heartPop 0.3s ease; }
.stagger-1 { animation-delay: 0.05s; }
.stagger-2 { animation-delay: 0.10s; }
.stagger-3 { animation-delay: 0.15s; }
.stagger-4 { animation-delay: 0.20s; }
```

---

## Data Model

### Experience Type

```ts
// lib/experiences.ts
export type ExperienceCategory = 'Adventure' | 'Nature' | 'Music' | 'Food' | 'Culture' | 'Water'

export interface Experience {
  id: number
  destination: string     // "Negril"
  parish: string          // "Westmoreland"
  title: string
  price: number           // per person USD
  duration: string        // "4 hrs"
  rating: number          // 4.7–5.0
  reviews: number
  category: ExperienceCategory
  creator: string         // handle without @
  followers: string       // "287K"
  gradient: string        // CSS gradient
  emoji: string           // thumbnail placeholder
  description: string     // 1–2 sentence reel card copy
  tags: string[]          // 3 short pills
  highlights?: string[]   // 4 bullet points
}
```

### Cart Item & Zustand Store

```ts
// lib/cart.ts
export interface CartItem extends Experience {
  travelers: number   // default 2
  date: string        // ISO date, default today+14
}

interface CartStore {
  items: CartItem[]
  addItem:         (exp: Experience) => void   // idempotent
  removeItem:      (id: number) => void
  updateTravelers: (id: number, travelers: number) => void
  updateDate:      (id: number, date: string) => void
  clearCart:       () => void
  isInCart:        (id: number) => boolean
  subtotal:        () => number                // sum(price * travelers)
  fee:             () => number                // Math.round(subtotal * 0.05)
  grandTotal:      () => number                // subtotal + fee
}
// Use persist middleware, key = 'mapl-cart'
```

---

## Jamaica Experiences (10 total)

Populate `lib/experiences.ts` with exactly these:

| # | Destination | Parish | Title | $ | Dur | Cat | Creator | Emoji |
|---|---|---|---|---|---|---|---|---|
| 1 | Negril | Westmoreland | Rick's Cafe Cliff Diving & Sunset | 85 | 4 hrs | Adventure | yardie.adventures / 287K | 🌊 |
| 2 | Blue Mountains | St. Andrew | Sunrise Coffee Trek & Farm Tasting | 120 | 6 hrs | Nature | peak.jamaica / 94K | ☕ |
| 3 | Kingston | Kingston | Reggae Roots: Studio Session & Sound System | 95 | 3 hrs | Music | irie.kingston / 421K | 🎵 |
| 4 | Boston Bay | Portland | Jerk Pit Master Class with Devon | 75 | 4 hrs | Food | jerk.legend / 156K | 🔥 |
| 5 | Ocho Rios | St. Ann | Dunn's River Falls & Hidden Blue Hole | 110 | 5 hrs | Adventure | ochorios.vibes / 203K | 💧 |
| 6 | Nine Mile | St. Ann | Bob Marley Heritage Pilgrimage | 145 | Full day | Culture | roots.culture / 312K | 🌿 |
| 7 | Treasure Beach | St. Elizabeth | Sunrise Fishing with Local Fishermen | 65 | 3 hrs | Culture | trench.treasure / 67K | 🎣 |
| 8 | Port Antonio | Portland | Rio Grande Bamboo Rafting | 130 | 3 hrs | Nature | portantonio.raft / 88K | 🎋 |
| 9 | Negril | Westmoreland | Seven Mile Beach Snorkel & Rum Punch | 90 | 3 hrs | Water | negril.watersports / 145K | 🤿 |
| 10 | Kingston | Kingston | Kingston Street Food & Market Crawl | 55 | 3 hrs | Food | eat.kingston / 198K | 🍖 |

---

## Component Specs

### app/layout.tsx
- Load `Syne` and `DM_Sans` via `next/font/google`, expose as CSS vars `--font-syne` and `--font-dm-sans`
- Body: `overflow: hidden`, background `#08080A`
- Outer wrapper: `display:flex; height:100dvh`
- Children: `<LeftNav />` + `<main style={{flex:1, overflow:'hidden'}}>{children}</main>`
- Metadata: title "MAPL Tours — Experience Jamaica Like a Local", themeColor "#08080A"

### LeftNav
- `'use client'` — uses `usePathname()` and `useCartStore`
- `width: 66px`, `height: 100dvh`, `background: var(--nav-bg)`, `border-right: 1px solid var(--border-subtle)`
- **Top**: logo — Syne 800, `color: var(--gold)`, links to `/`
- **Nav items** (44x44px, `border-radius: 12px`):
  - `>` -> `/` (Feed)
  - `O` -> `/explore` (Explore)
  - `@` -> `/profile` (Profile)
  - Active: `background: rgba(255,179,0,0.15)`, `border: 1px solid rgba(255,179,0,0.3)`, `color: var(--gold)`
  - Inactive: `color: rgba(255,255,255,0.4)`, transparent border
  - Hover tooltip label to the right of each icon
- **Bottom**: Cart icon (only when `items.length > 0`) with gold badge count, links to `/checkout`

### FeedView
- `'use client'`
- Container: `className="feed-container"`, `flex: 1`
- Each reel: `<div style={{height:'100dvh', scrollSnapAlign:'start'}}>` -> `<ReelCard />`
- Track `currentIndex` via `scroll` event: `Math.round(el.scrollTop / el.clientHeight)`
- Like state: `useState<Set<number>>`, passed to each ReelCard

### ReelCard
Layers (bottom to top):

1. Full-card gradient background (`background: exp.gradient`)
2. Radial highlight: `radial-gradient(ellipse at 50% 42%, rgba(255,255,255,0.04), transparent 65%)` — pointer-events none
3. Top scrim (z=2): `linear-gradient(180deg, rgba(0,0,0,0.72), transparent)`, height 200px, position absolute top
4. Bottom scrim (z=2): `linear-gradient(0deg, rgba(0,0,0,0.92), transparent)`, height 340px, position absolute bottom
5. **Story segments** (z=3): `position:absolute, top:16px, left:16px, right:16px` — flex row of segments, filled if `i <= currentIndex`
6. **Creator row** (z=3): `position:absolute, top:36px, left:16px` — gradient avatar circle + @handle + follower count + "Follow" ghost button
7. **Center emoji** (z=1): `position:absolute, top:50%, left:50%, transform:translate(-50%,-58%)`, fontSize 110px, `filter: drop-shadow(0 12px 48px rgba(0,0,0,0.5))`
8. **Right action column** (z=3): `position:absolute, right:14px, bottom:210px` — 3 action buttons stacked with 20px gap
9. **Bottom info** (z=3): `position:absolute, bottom:0, left:0, right:80px, padding: 0 18px 22px`

**Action button component**: 48x48px circle (`rgba(255,255,255,0.12)`, `backdropFilter:blur(12px)`, `border: 1px solid rgba(255,255,255,0.18)`) + label below. Buttons: like, add, share.

**Bottom info layout**:
- Category badge (colored pill, `catColor` bg) + destination, parish
- Title: Syne 700, fontSize 20
- rating (reviews) + duration
- Tag pills (`.tag` class), 3 tags
- Price row: "FROM" label (tiny uppercase) + `$XX` (Syne 800, 24px) + `/person` + spacer + CTA button
- CTA: `btn-primary`, gold when not in cart -> green when in cart; text "Add to Itinerary" / "Added to Trip"

### ExploreView
- `'use client'`, filters: category, parish, search (all local state with `useMemo` for filtering)
- **Sticky header** (`background: var(--nav-bg)`):
  - Title "Explore Jamaica" (Syne 700, 20px)
  - Search bar: rounded-full, search icon + text input
  - Category pills: `['All','Adventure','Nature','Music','Food','Culture','Water']` — active = gold bg
  - Parish pills: `['All Parishes','Kingston','St. Andrew','St. Ann','Westmoreland','Portland','St. Elizabeth']` — active = green tint
- **Grid**: `display:grid, gridTemplateColumns:'1fr 1fr', gap:12px`
- **ExploreCard**: aspect ratio 0.78, gradient bg, emoji centered (fontSize 60px), bottom overlay with category, title, price, "+ Add" button. Hover: `translateY(-4px) scale(1.01)` + box-shadow.
- Empty state: "No experiences found."

### ItineraryPanel
- `'use client'`, returns `null` if `items.length === 0`
- `width:300px, height:100dvh, background:var(--nav-bg), border-left:1px solid var(--border-subtle), flex-shrink:0`
- `className="animate-slide-right"` on mount
- **Header**: "Your Itinerary" (Syne 700) + "{n} experience(s) - Jamaica trip"
- **Item rows**: 58px gradient thumbnail + title (truncated) + destination - duration + `$price x travelers` in gold + remove button
- **Footer** (`border-top`): Subtotal + Booking fee (20%, see `lib/checkout-pricing.ts`) + Total (Syne 800, gold) + "Checkout" `btn-primary` full-width -> href="/checkout" + "Flexible cancellation within 48 hrs of booking" note

### CheckoutView (2-step, REAL payments)

> The MVP-era description of a 3-step shell with a fake card form and
> `setConfirmed(true)` is long gone. The current flow moves real money:

- **Step 1 (details)**: trip date + traveler counters (clamp 1-12), contact
  fields, special requests, and the **liability waiver checkbox** — the
  advance to step 2 is blocked until every required field and the waiver
  validate. The server check is narrower than it sounds: `/api/checkout`
  refuses a tour checkout only when `waiverAccepted` is PRESENT and not
  `true`. A request that leaves the field out is still priced and gets a
  pending row and a PaymentIntent (or, fully gift-covered, a paid booking),
  just without the stamp; the one-page
  quiet save omits it on purpose, and Pay sends `true`.
  `waiver_accepted_at` (migration 028) is stamped only on a request that
  carries `waiverAccepted: true`, so the stamp, not a server gate, is the
  evidence. Making it a hard require would break the quiet save.
- **On entering step 2**: POST `/api/checkout` — the server re-prices the
  cart from the catalog (never trusts client amounts), enforces the 12h lead
  time and the 8h/day cap, inserts a `pending` booking row (atomic on the
  unique `(cart_hash, booking_type)` partial index), mints a PaymentIntent
  (idempotency-keyed per booking row), and returns its `clientSecret`.
- **Step 2 (payment)**: Stripe **Payment Element** (`StripePaymentPanel`) —
  card / Apple Pay, `confirmPayment` with a `return_url` of
  `/checkout/confirm`. A fully-gift-covered tour cart shortcuts straight to
  confirmation with no PaymentIntent — but buying a gift card itself
  (`app/api/gifts/checkout`) always mints one.
- **Fulfillment** happens in the webhook (`app/api/webhooks/stripe`):
  pending→paid CAS flip, traveler + operator emails (Resend), reward
  consumption, calendar sync. The confirm page renders from Stripe +
  Supabase; GA4 `purchase` fires there, deduped by booking ref.

### One-page checkout (Sept 2026, REAL payments)

`app/checkout` and `app/transfers/checkout` now render `components/checkout/one-page/OnePageCheckout.tsx` and `components/transfers/one-page/OnePageTransfersCheckout.tsx`. The two-step views above are no longer mounted. Shape, top to bottom: the trip or ride (editable), the guest's details, payment with the terms line and one pay button. Shared pieces live in `components/checkout/one-page/` (`DeferredPaymentPanel`, `fields`, `useHydrated`) and the pure form rules in `lib/checkout-form.ts` (tested in `tests/unit/checkout-form.spec.ts`).

Rules, enforced in code:
- **The server contract is unchanged.** Both pages POST the same bodies to `/api/checkout` and `/api/transfers/checkout` as the old views did; the server still prices the cart, owns the pending row, mints and reuses the PaymentIntent, and the webhook still flips paid. The only client-side novelty is Stripe's deferred-intent flow: the Payment Element and Apple/Google Pay mount with `{ mode: 'payment', amount, currency }` before any intent exists; on Pay we run our validation, `elements.submit()`, create or reuse the intent, `elements.update({ amount })` to the server's `amountDue`, then `confirmPayment`. Do not pass `paymentMethodTypes` to Elements: the server mints intents with automatic payment methods and Stripe refuses to confirm across the two configurations.
- **Save early.** Once the details are complete (contact, place, date; legs for transfers) the page quietly creates the pending booking after 2.5 s, so an abandoned checkout is visible in the admin and to the recovery email. On transfers the same order key means the Pay tap reuses that intent instead of POSTing again. On tours the quiet save leaves `waiverAccepted` out (so the server neither refuses nor stamps it), and the order key includes the waiver, so Pay POSTs once more with `waiverAccepted: true`; the server hands back the same row and intent by cart hash and stamps `waiver_accepted_at` on it.
- **One POST at a time, and a changed order supersedes.** Both pages send through `components/checkout/one-page/intent-session.ts` and read every answer with `readCheckoutAnswer` (`lib/checkout-form.ts`); do not add a second fetch path. The session reuses the same order's intent, shares a request already on the wire, and sends one POST at a time, so a Pay tap waits for a quiet save in flight. A POST for a changed order (party, date, email, a code, the reward) carries `supersedeBookingId` naming the newest booking any answer issued, success or refusal; it is never part of the order key. The server cancels that row and its intent only if it is still pending or declined and the requester's own, and skips it when it is the row it answers with. On a 409 `rewardConflict` the tour page unticks the reward and shows the repriced total above the Pay button; it never retries for the guest. Before confirming, the panel reads the intent back from Stripe (`payableIntent`): one another tab canceled is asked for once more with `fresh` instead of being confirmed. Tested in `tests/unit/one-page-supersede.spec.ts`, partly against the real tour route.
- **Never "Your itinerary is empty" before the cart has loaded.** `useHydrated` renders a loading card until zustand persist reports hydration; it is false on the server and on the first client render so SSR and hydration always agree (`store.persist` does not exist without localStorage).
- **Fewer decisions.** No pickup-time field on tours (the operator sets it; the page says so), no country field (Stripe reads it from the card), the note and the day builder are collapsed. Transfers ask for the time the flight home DEPARTS and derive the hotel pickup from `MIN_PICKUP_LEAD_MIN`; the guest can adjust it. Flight numbers stay required for every leg the ride has because the server requires them.
- **Mobile.** 16px inputs (no iOS zoom), 44px targets on every standalone control, the order summary inline before payment, and a bottom bar with the total that shows only while the payment card is off screen. From 900px the summary is a sticky rail.
- **Testing.** Walk it on the dev server (`:3100`) with an `@example.com` email; a test card on the live key produces a clean decline and proves the intent path without charging. Remove the rows you created (and cancel their PaymentIntents) afterwards. Never complete the details form on production: that creates a live pending row and intent.

### One trip is paid for once (Dec 20 2026)

A guest whose card was charged while the phone lost Stripe's answer ("you have not been charged") could tap Pay again and be charged twice: the webhook had marked the booking paid, the routes looked the named booking up among pending and declined rows only, and minted a second intent. Found on the Dominican site and reproduced against both routes here; no guest had paid twice (31 paid bookings checked). Ported from that site (`lib/already-paid.ts`, `lib/unsettled-payment.ts`). Do not remove either half.

- **Both checkout routes** ask `namedBooking` first, before any code or price (the first payment has used up a one-use code), and again once the new row is in, because the webhook can land in between. Paid and theirs (same email, or this browser's booking proof) answers `alreadyPaid`. A read that fails takes no money (503). A refunded booking, or another guest's, changes nothing; a second trip booked on purpose names nothing.
- **After a reload** the tab still names it: Pay keeps the booking id in sessionStorage until the tab hears the end (a day at most), and the page says "Your payment went through." in place of the card form (`PaidAlready`).
- **A gift card that covered everything**: the same order within 10 minutes with the card it just emptied is answered with its confirmation (`settledByThisGift`). Buying a gift card asks Stripe how the last payment ended before another is made.
- **The quiet save** never goes out once Pay has sent its request, the reminder job skips an order already paid (`cart_hash`), and a checkout restored by Back after paying loads fresh.

Tests: `already-paid.spec.ts` and the "already paid" and "gift card has just settled" blocks in `checkout-paths.spec.ts` and `transfers-checkout-paths.spec.ts`.

### Purchase matching for Meta and GA4 (Oct 2026)

A paid booking reaches Meta's dataset 0055 three ways under one event id, the booking ref: the pixel on the confirm page, the pixel's Conversions API Gateway relay (OpenBridge, an AWS and a Cloud Run endpoint, operator unknown since Oct 6), and the Stripe webhook's own Conversions API call (`lib/meta-capi.ts`). Event Match Quality for Purchase was 6.1 (IP, browser, `_fbp` only) because the copy Meta keeps carried no email.

- **One normaliser for both halves,** `lib/meta-match.ts`. Email lowercased. Phone to digits with the country code: ten NANP digits get the 1, `+`/`00` carries its own, `(0)` after a country code and a trailing extension are dropped, anything else is left out. Names are lowercase letters only. Country is ISO-2. `external_id` is the normalised email. `tests/unit/meta-match.spec.ts` pins the server's digests to the ones the live pixel produced.
- **Server:** hashed em, ph, fn, ln, country, external_id, plus fbp/fbc. No IP or full user agent, because the booking keeps neither (deliberate, `lib/attribution`). Adding them would change both checkout routes and the privacy page: owner's call.
- **Browser:** `DeferredPaymentPanel` calls `rememberPurchaseMatch` synchronously right before `confirmPayment`, and on the gift-covered and already-paid paths. It stores the normalised fields in sessionStorage (`mapl-meta-match`, bound to the booking ref, never for DNT/GPC). A decline or a failed confirm calls `forgetPurchaseMatch`; a redirect payment that fails at the bank never returns to the panel, so its entry waits in the tab (bound to that booking) until the next Pay or the tab closes. On the confirm page, `trackPurchase` takes them once (always deleting; 6 h limit; another booking's are dropped) and calls `fbq('init', META_PIXEL_ID, fields)` right before the Purchase. The confirm pages still never print contact details.
- **What the pixel then does is in the privacy page; change the two together** (`tests/unit/privacy-processors.spec.tsx` pins the copy). It keeps those details for every later event as the guest moves around the site, until a reload or the tab closes, because a third init is refused as a duplicate. The phone goes to the pixel with a leading `+`, or fbevents prefixes the Gateway's alternate copy with the browser locale's country code. 0055's automatic matching, which predates this, also sends typed details on a button or link tap.
- **Never send a "test" Purchase to 0055** to check the format: Meta counts test events for ads. Verify on the next real sale instead: the Dataset Quality API (`dataset_quality?dataset_id=1607953960710055`) for match keys, and the pixel `stats` with `aggregation=custom_data_field` (only the server copy carries `order_id`). The webhook logs Meta's rejection reason and any warnings.
- **GA4** gets the purchase from gtag on the confirm page and from the webhook's Measurement Protocol call (`lib/ga4-server.ts`, `GA4_API_SECRET`), deduped on `transaction_id`. Both skip opted-out guests, and GA never receives contact details.

### Confirmation pages are private (Oct 31 2026)

The confirmation address carries the PaymentIntent id (or a gift-covered booking's id), and GA4, the Meta pixel and Hotjar all record page addresses, so anyone holding a guest's link used to see their name, hotel, flights and pickup times. `/transfers/confirm` and `/checkout/confirm` now show the trip only to a browser that proves it booked it, or to a guest signed in as the booking's owner; everyone else gets `components/checkout/PrivateConfirmation.tsx` (booked, the reference, "Sign in to see my trip" to `/login?redirect=%2Fprofile`).

- **The proof** is one HttpOnly cookie, `mapl_trip` (`lib/confirm-proof.ts`): a signed booking proof that both checkout routes attach to any answer naming a booking (`withConfirmProof` wraps their POST; the answer itself never changes), and the client secret Stripe appends to a redirect return, which the middleware now keeps in the cookie instead of discarding (still never in the address).
- **Signed in**: the same ownership rule as `/api/profile/bookings` (linked `user_id`, or the booking email once verified), in `canSeeConfirmation`.
- `ConfirmClient` (cart clear, purchase events) renders only in the full view, so opening someone's link never reports a sale.
- **Gift codes too:** the middleware also keeps the client secret on `/gifts`, `StripePaymentPanel` hands it over after a payment that needed no redirect, and `/api/gifts/reveal` refuses (403) any request whose proof cookie lacks that intent's secret, before it says anything about the payment (`gift-reveal-route.spec.ts`). The 30-minute window still applies.
- **Sign-in is Google or email** (Apple is not enabled in Supabase, so its button was removed). A guest sees their bookings once their email is verified; `mailer_autoconfirm` is off, which that rule depends on.
- Any doubt is the private view, never an error. Tested in `confirm-proof.spec.ts`, both page specs and the real tour route (`one-page-supersede.spec.ts`).

### Tour prices by pickup area, and the prices desk (Nov 2026)

Dunn's River (1), Blue Hole (2) and the both-falls package (18) are priced by where we pick the guest up (Collin, Nov 12 2026): a flat rate for 1 to `tierMax` per zone, `extraPerPerson` for each guest past it, plus `perPersonAddon` for every guest on the package. Zones, west to east: `negril`, `lucea`, `montego_bay`, `trelawny`, `runaway_bay`, `ocho_rios` (`lib/tour-zones.ts`). A zone left out of `zoneRates` is not sold online from there.

Bamboo rafting (3) and both horseback rides (8, 9) are priced **per person** by pickup area (Collin, Nov 13 2026: the raft is "$100 per person", "$90 per person" from Montego Bay and "$150 per person" from Negril; horseback is $100 everywhere and $150 from Negril). That is a `per_person` card with `zoneRates`: every guest pays the zone's rate at any party size (`isPerPersonByArea`), and `tierMax` and `extraPerPerson` are not read. The raft had been sold at $128 for a party of up to 3, which lost money on every couple.

The same day he said "all the prices I give you is from 1-4 persons not 1-3", so the first rate of every card covers 1 to 4.

Rasta ATV Safari (5), jet ski (10) and parasailing (11) are priced **per person** (Collin, Nov 14 2026, asked whether three people pay $150 together or $150 each: "Yes each individual pays $150 per person"; and the same from every pickup area: "No all areas or the same that I give"). The card is `per_person`: his sheet's first rate for each of 1 to 4 guests and its "4-more" rate each from 5 (asked what five or more pay with $140, $100 and $90 put to him: "Yes all individual activities goes per person"). They had been held as "$X for 1 to 3" for the party, which sold a couple the safari for $192 against the $300 he is owed. One thing to know: on the jet ski and parasailing five guests pay less in total than four (4 x $130 against 5 x $100), the only cards where that happens. It is his two rates, not a slip, and `collin-sheet.spec.ts` pins it.

What else he said that day, and where it stands:
- **"For all excursions it has to be 2 or more person to book any excursions."** Not enforced yet. `minGuests` exists (the zipline has 2) and only the tour email reads it; checkout, the cart and the agent tools still take a party of 1. Whether a solo guest is refused or pays for two is the owner's call (asked Nov 14 2026). Until it is built, do not describe any tour as bookable for one. The tour email (back on Nov 16 2026, `TOUR_UPSELL_ENABLED=1`) mails no party of one (`solo_party`) until this is settled, and, on the owner's word that day ("Make sure to not send email to anyone with accessability or kids"), no booking whose note mentions an accessibility need or a child of any age (`accessibilityNeed`, `hasBaby`, `hasChild` in `lib/tour-upsell.ts`, matched generously). The ride checkout asks for a party size, not ages, so the note is the only place a child shows.
- **The clear kayak shoot is in the sea**, and the guest gets "25 or more edit pictures 3 videos with song of choice". On Nov 15 2026 he added: "Beach in Montego Bay no special beach", "Shoot take 30-35 minutes", "1-2 days time for pictures". The listing (12) and the Raft + Kayak package (17) say so; the duration stays "1 hr at the beach" because the 8-hour daily cap reads that number (`parseDurationHours`), and the shoot's 30 to 35 minutes is in the text. He agreed we may use his kayak photos; whether the woman in them has agreed herself is not known, and the site still shows stock until the owner supplies the files.
- **"Horseback Riding" is both rides**, Rose Hall is in the Montego Bay area (it already was), and to "zipline, ATV Off-Road, tubing and the clear kayak: same price from every area, or more from Negril?" he answered only "Yes"; they stay one price everywhere.
- Still unanswered: the zipline's rate for bigger groups, lunch on the full-day packages, and the hotel areas put to him (Round Hill, Green Island, Couples Tower Isle, Tryall, Meliá Braco).
- **The Rasta ATV Safari (5) is paused** (Collin, Nov 15 2026: "Can you pause on the Rasta safari tour i am going to reach out to them tomorrow and confirm the pricing"), see "Tours paused" below. Its per-person card stays as it is until he confirms.
- **The Ride 'n' Swim (9) is a beach ride, then into the water** (Collin, Nov 15 2026): "Horseback riding is done in your bathing suits water shoes thats all you need towel and a change of clothes ... It's basically just riding one the beach then in the water and they will always have a tour Guide along with them on the tour", and phones may be carried "at your own risk has long at they can manage doing so". The listing says so (no trail leg, no trousers, no phones left with a ground crew). Still open: whether the Horseback Riding Trail (8, country lanes and long trousers) is a ride he runs at all, helmets, and whether the horse swims or wades.
- **Rick's Cafe (14) is sold from the west only** (owner, Nov 16 2026). Asked whether the Triple Pack's "$90 / $80 / $65 per person" from Ocho Rios, Runaway Bay and Falmouth goes on top of its $250, Collin answered by voice note that it is a different day from those areas: Seven Mile Beach, then Rick's Cafe, at $90 (Ocho Rios), $80 (Runaway Bay) and $65 (Falmouth, his text) per person, 4 or more, the same per person at any size, because the drive is long. Rick's had been $200 for up to 4 from every area, below that. Its card is now by area for Negril, Lucea and Montego Bay only, at the same $200, so the Ocho Rios side cannot buy it (checkout refuses the zone, the tour email skips it). `tierMax` is 5, not 4: by area the extra $40 is for each guest past the cover, while the old group card charged $40 a person for the whole group from 5 (so five paid $200), and 5 keeps every party at its old price (`collin-sheet.spec.ts`). Still to confirm with Collin before the east is sold: that day has no ATV or zipline (the note reads "It would include ATV and zipline", the rest says only the beach and Rick's), the price from Montego Bay, Lucea and Negril, and whether the Triple Pack is still sold from the Ocho Rios side.

Rules, enforced in code:
- **Four ways to price, one name each.** `kindOf` (`lib/tour-rates.ts`): `group`, `per_person`, `area`, `area_person`. The desk asks only for what a kind needs (per person by area: the six area rates and nothing about tiers), and `tests/unit/tour-rates-desk.spec.ts` opens every catalogue card and saves it untouched, expecting the same card back. A new shape must reach every reader in the same change: `tourOperatorCost`, `parseRateCard`, `describeRateCard`, `rateCardChanges`, the desk, `ZonePriceList`, the tour page's structured data, `llms.txt`, the agent tools.
- **A price's unit is read from the card, never typed.** `priceUnitLabel`, `ZonePriceList`, and for blog sentences `blogPrice` / `blogUnit` / `blogFrom` / `blogShare` / `blogInArea` (`lib/blog-prices.ts`). Typed sentences outlive the card: on Nov 14 2026 a post still sold the raft at "$128 for up to three" a day after it became $115 per person, and three said Nine Mile was "for up to three" after it covered four. `tests/unit/blog-tour-prices.spec.ts` reads every post: a "$123" in a sentence that links a tour must be a price that tour's card charges, and "for up to N" must be that card's number. Other people's prices are written "US$25" and are left alone. The help page's group answer reads its party size from the cards too (`GROUP_PARTY_LIMITS`).
- **A save at the prices desk must never fail the deploy that publishes it.** The desk accepts a card with any one pickup area or more, so an area can be switched off there. Nothing that loads during a build may throw because of that: a failed build leaves the old prices live and holds back every other change in the same save, with nothing on the desk to say why. A blog clause that quotes one area's price goes through `blogInArea`, which carries the wording for when that area is not sold; for a few hours on Nov 14 2026 `blogPrice` threw instead, and a simulated save (Dunn's River without Montego Bay) stopped the build. Checked with a full build under that save: 510 pages. `blog-tour-prices.spec.ts` fails when a post is on its other wording, which is the cue to rewrite the passage; tests are not part of a deploy.
- **Where a tour is not booked from, the guest is told by name** (owner, Nov 16 2026: "make sure the customer has clear communication ... everything needs to be intuitive"). The tour page's area list names the areas it is not booked from online (`notSoldAreasNote`). At checkout, once the guest has said where they are staying, the pickup note, a red line under the tour (Remove points to it) and the payment line all say where it IS booked and the two things to do, write to contact@mapltours.com for a price or remove it (`notSoldOnlineLine`), never "choose another pickup": a guest cannot move hotels to buy a tour. The server's refusal is the same sentence. An agent asking for a known area the tour is not booked from gets no price (`bookableOnline: false`) and `start_tour_booking` refuses before anything enters the cart.
- **One resolver.** `zoneOfPickup` (`lib/tour-zone-of.ts`) decides the zone for the checkout page, the checkout server, the agent tools and the tour emails alike. Precedence: a listed pickup place, then an exact transfer-hotel name, then the area the guest chose for a typed place. Text naming two areas, or none we price, gets no zone, so nobody is quoted the cheaper one by accident.
- **Checkout never guesses.** `priceTourCart` refuses a zone-priced tour without a zone it sells, in words that say what to do; the guest's area travels as `customer.pickupArea`, a typed place is stored with its area label, and the pickup is part of the order key, so changing it supersedes the intent. Without a zone the site shows the cheapest zone as a "from", never as a price.
- **Prices are never typed.** Every headline price is derived from the rate card. Cards are edited at `/admin/tour-rates` (`components/admin/TourRatesDesk.tsx`, styles: the `.rd` block in `globals.css`), validated by `parseRateCard`, stored with a change-log row by one database function (migration 037), and published by a deploy: `scripts/snapshot-tour-rates.mjs` (prebuild) copies them into `lib/tour-rates.snapshot.json`, `lib/experiences.ts` applies them at load, and a card that does not validate throws, failing that deploy. So the page, checkout, emails, llms.txt and the agents always price from the same cards. Go-live order and the build hook: GO-LIVE.md section 9.
- **The desk's review shows the guest's consequence**, not only Collin's: `lib/tour-rate-impact.ts` finds every group size whose guest price moves, so a change that only touches big groups never reads as "no change".

Tests: `tests/unit/tour-zones.spec.ts` (every transfer hotel has a deliberate zone), `tour-rates.spec.ts`, `tour-rates-desk.spec.ts`, `tour-rate-impact.spec.ts`, `admin-tour-rates-route.spec.ts`, `collin-sheet.spec.ts` (every rate, as Collin gave it), and the zone cases in `checkout-paths.spec.ts` (group and per person, against the real route) and `webmcp-tools.spec.ts`.

### Prices at 15%, and Collin paid to his own Wise account (Nov 24 2026)

Owner, Nov 23 and 24 2026: Collin sent his Wise US-dollar account details; the owner asked "what other fees can we remove?", then "reduce tours by 3.22%. Is our profic now are 15% for both rides and tours?", and in the question dialog "reduce both to 15%" and "Exactly 15% on every ride". This supersedes the margins in the two sections below; their history stands.

- **Collin is paid to his own Wise account** (recipient 1654978546; `WISE_PAYOUT_RECIPIENTS` maps all three driver names to it). Wise routes it balance to balance: US$0, in seconds (quote payOut `BALANCE`). The Payoneer route (recipient 1649824811) was 0.30% and two business days, and stays saved as a fallback. A US$1 test went first (transfer 2513156229); the job's first payment there, US$81 on Nov 24, was in his account within three minutes. No code changed: `parseQuote` matches the quote's own payOut.
- **Sent the bank day before the trip.** `PAYOUT_TRANSIT_BUSINESS_DAYS=0` on Netlify (owner: "Day before the trip"), so each part goes at 09:30 on its arrival day (`arrivalDayFor`): it lands on the same days as before and leaves MAPL's balance two business days later. Saturday and Sunday trips are paid on the Friday, a Monday trip on the Monday morning.
- **No payout allowance in any price**, because paying costs nothing. `getTransferPrice` is the driver's rate times (1 + `TRANSFER_MARGIN` 0.15) plus US$0.30, over (1 - 0.037), rounded up; `tourPrice` the same with `TOUR_MARGIN` 0.15. MAPL keeps 15% of the rate after card fees, never less and never a whole dollar more. If a payee is ever paid by a route that costs money again, the price has to carry that cost again.
- **What moved.** Every tour price fell, about 3% on average: Dunn's River for 2 from Montego Bay $345 to $335, from Ocho Rios $235 to $228; the raft for 2 from Montego Bay $222 to $216; Rick's Cafe for 4 $247 to $240. Rides: 1,726 of 2,786 fares fell (by up to $5), 470 stayed and 590 rose (by up to $4, long trips such as GoldenEye and Jakes), 0.6% lower on average; Negril round trip $195 to $194, one way $109 to $108; Runaway Bay $174 to $173; the cheapest fare $21 to $19. The owner chose an even 15% over keeping every fare at or below its old price. Before, rides kept 13.7% to 34.4% of the driver's rate (the old allowance had become profit) and tours about 18.6%.
- **A hand payment through Remitly now loses money on the cheapest fares** (28 of 2,786; at worst US$1.89, a Deja Resort round trip for one), because no price carries Remitly's cost any more. The job pays every part; paying by hand is the exception.
- **The cash flow** counts a payment the job has yet to send at Wise's fee to Collin's own account, nothing (`WISE_FEE_RATE` 0 in `lib/payout-fees.ts`); payments already sent keep the fee Wise reported (US$0.49, 0.24 and 0.50 on the Payoneer route). The notes on `/admin/cashflow` read the constants.
- **Stripe's fee is confirmed** on the first charge settled in US dollars (Nov 23): US$7.52 on US$195, exactly 3.7% plus US$0.30, so `CARD_FIXED` stays 0.30.
- **Not changed:** paid bookings, Collin's rates and the rate cards, the Drax Hall payment link (US$178), the paused Google Ads (they still name older fares). The giveaway rules (US$128) came down with the giveaway on Dec 2 2026 and went back up, as published, the same day to hold the winner announcement.

Tests: `transfer-price-rule.spec.ts` and `tour-price-rule.spec.ts` (every hotel, trip, tour, area and party: 15% after card fees with at most a dollar of rounding; rides within US$5 down or US$4 up of the Nov 21 fares; every tour cheaper than the Nov 19 rule), the guest prices pinned in `tour-rates`, `tour-rate-impact`, `collin-sheet`, `checkout-paths`, `webmcp-tools`, `booking-confirmed-per-person`, `transfer-pricing`, `trip-tips-emails` and `abandoned-cart`, and `payout-fees.spec.ts`. The trip tips' "Round trips cost about 10% less than two one-ways" holds at 9.7% to 13.2% (the test keeps every fare between 8% and 14%).

### The cancellation charge is 10% (Dec 5 2026)

Owner, Dec 5 2026: "lets look in to our cancellation policy, can we now lower it?", then in the question dialog "10%" (offered 5%, 10%, free and keeping 20%) and "Not now" to scoping a window that runs until a few days before the trip. The charge had been 20% since Aug 16 2026.

- **What a cancellation costs.** Stripe keeps its fee when we refund (3.7% plus US$0.30 on a US-dollar charge; the two test refunds, Apr 26 and Oct 8 2026, returned no fee). The driver or operator is paid the morning before the trip, so inside the window nothing has usually gone to them. At 20% MAPL netted more from a cancellation than from the trip on 2,792 of 2,800 ride fares and on all 624 tour prices (Negril round trip for 2: US$31.32 against US$24.52). At 10% it never loses money on a cancellation and never nets more than the trip (the same ride: US$11.92). On a booking made a day or two before the trip Collin may already be paid when the guest cancels; that is recovered from him by hand, as before.
- **One number.** `ADMIN_CHARGE_RATE` and `ADMIN_CHARGE_PERCENT` in `lib/refund-pricing.ts`. Every sentence that states the charge reads it: the Terms (dated December 5, 2026), the checkout's policy dialog, both FAQs, llms.txt (rides and tours), the about, safety and both confirmation pages, the home page's reasons, the tour details sheet, the booking-rules tip (p4), and the confirmation, refund-request, cancellation and cart-reminder emails. `tests/unit/cancellation-copy.spec.ts` fails on a percentage typed beside the charge anywhere in app, lib, components or emails.
- **The receipts print the percentage only when it is true.** The cancellation receipt and the request email say "Administration charge (10%)" only when the charge is 10% of what was paid; a refund quoted at 20% before the change, or made by hand, shows the amount alone.
- **The bio page types it** (`components/Finder.tsx` and `components/Faq.tsx` in mapl-bio): change it there too.
- **Not changed:** the 48-hour window from payment, nothing refundable once the trip has begun, and the referral terms (they name the window, not the charge). No guest had asked to cancel as of Dec 5 2026 (20 paid bookings).

### Tour prices without the old fees (Nov 19 2026)

Superseded on Nov 24 2026 by the 15% rule above; kept as history.

Owner, Nov 19 2026, after Stripe began settling in US dollars (Nov 18) and Wise began paying Collin (0.30%): "do that everywhere", of "If you lowered tour prices by the 3.7% we discussed, you'd be back at about 14%, with the same dollars you kept before", and "Make it perfect, there can be no mistakes". Every tour price is `tourPrice` (`lib/experiences.ts`), so the change is one formula: the operator's rate times (1 + `TOUR_MARGIN` 0.1822 + `TOUR_PAYOUT_RATE` 0.003) plus US$0.30, over (1 - 0.037), rounded up. It replaced a 15% margin, a 5% Remitly cover and card fees of 5.7% (with Stripe's 2% conversion) over US$0.22. Collin's rates and the rate cards did not change; only what the guest pays did.

- **MAPL keeps 18.22% of the operator's rate after card fees and the Wise payment:** what the old formula left it after Remitly's real cost (1.78% plus about US$2.80 a payment). So no tour got cheaper out of MAPL's pocket; on each booking MAPL keeps about US$2 to 2.80 more than before.
- **Why not the exact old dollars (the owner was first shown a table that did that, e.g. Dunn's River for 2 from Montego Bay at $343):** passing on Remitly's flat US$2.80 per booking makes a per-person price stop multiplying ("$109 per person", two guests charged $220). Proportional pricing keeps n guests at no more than n times the price for one. The prices went 2.6% to 3.6% down instead of about 3.7% (Dunn's River for 2 from Montego Bay $357 to $345, the raft for two from there $230 to $222, Rick's Cafe $255 to $247).
- **The card fee on a US-dollar charge is 3.7%** (2.9% plus 0.8% for a foreign card, as the live charges itemised it, the 2% conversion was a separate line) **and the fixed fee is taken as US$0.30** until the first charge settled in US dollars shows Stripe's real fixed fee; if it is lower, prices can come down by up to a dollar.
- **Rides followed on Nov 21 2026, by the conversion only:** see the next section.
- **Not changed, flagged to the owner:** the raft giveaway's contest rules (`app/giveaway/page.tsx`) still gave the prize's value and the refund cap as US$128, the raft's price for a party of up to three before Nov 13; contest rules are legal text. The giveaway closed on Nov 30 2026; its page was removed on Dec 2 and went back up the same day, on the owner's word, to hold the winner announcement (entries closed, no entry button, every rule as published).

Tests: `tests/unit/tour-price-rule.spec.ts` (every tour, paused ones included, every area it is sold from, parties of 1 to 12: cheaper than before, MAPL keeps at least what it kept, 18.22% of the rate, per-person totals never above n times one guest), and the guest prices pinned in `tour-rates`, `tour-rate-impact`, `collin-sheet`, `checkout-paths`, `webmcp-tools` and `booking-confirmed-per-person` (updated from the new rule, Collin's rates untouched).

### Ride prices without the 2% conversion (Nov 21 2026)

Superseded on Nov 24 2026 by the 15% rule above (the margin and the payout allowance); the rest of this section stands.

Owner, Nov 21 2026: "remove the 2% stripe conversion from the trasnfers and tours, make sure we keek our profit margin", then "make sure the new pricing is reflected in the cashflow of the admin dashboard as well", "Make sure to update GEO and everything else as well", and "there can be no mistakes". Tours had already lost it on Nov 19 (above). On rides the card fee in `getTransferPrice` (`lib/airport-transfers.ts`) is now a US-dollar charge's, `CARD_RATE` 0.037 and `CARD_FIXED` US$0.30 (it was 5.7% and US$0.22, Stripe's 2% conversion and C$0.30, verified to the cent on the last CAD charge, Nov 17). Nothing else in the formula moved.

- **MAPL keeps its margin.** `TRANSFER_MARGIN` stays 10%, and the payout allowance stays in the price at Remitly's size (`REMITLY_FLAT` US$2.91 a send, `REMITLY_FX` 2.05%) though Wise pays the drivers for about 0.30% since Nov 19, so the difference is MAPL's. After card fees and Wise, MAPL keeps at least 13.4% of the driver's rate on every ride, and at least US$2.57 more than before the Stripe switch. Taking the allowance down to Wise's cost (about 5% off, offered Nov 20) is the owner's call.
- **What moved:** 2,762 of 2,786 prices (every hotel, both trip types, parties of 1 to 7) fell $1 to $8; 24 stayed by rounding; none rose; no driver's rate changed. Negril round trip $199 to $195, one way $111 to $109; Runaway Bay $178 to $174; the cheapest fare $22 to $21.
- **No ride fare is typed anywhere a guest or an AI reads.** The home hero (`app/page.tsx` passes `cheapestFare('one_way')` to the reel, so the hotel list stays out of its bundle), the /transfers description, and the blog (`blogRideFrom`, `blogRideRange`, `blogRideCheapest` in `lib/blog-prices.ts`; "from" wherever an area has more than one fare; other people's prices "US$" in a sentence about our rides). llms.txt, structured data, the MCP and WebMCP tools and the trip tips already read the card. AUTOMATED-BLOGS.md has the rule.
- **Cart reminders quote today's fare** for one plain ride (no code, no gift card): `currentRideQuote` in `lib/cart-reminders.ts`, the trip the /book link rebuilds, priced and margined as checkout does, so the third email's code total is what the link charges. Anything else keeps its saved total.
- **The cash flow reflects it** (`/admin/cashflow`): "Payout fees" replaces "Remitly (est.)", part by part (`lib/payout-fees.ts`): Wise's own fee where Wise paid (shared over the trips on the payment, cents adding up), Remitly's estimate for a half ticked paid by hand (the job skips those whatever the day), Wise's 0.30% where the job will pay (day on or after `PAYOUT_FROM`), Remitly's estimate before it, rounded once per booking so an old trip reads exactly as before. "Settled" shows each charge in the currency Stripe paid out (C$ until Nov 18, US$ since). The notes under it read the constants.
- **Not changed:** paid bookings (they keep what they were charged), the Drax Hall payment link at US$178 (the site's Runaway Bay fare it matched is now $174; the owner's call), and the Google Ads account: 145 ads, sitelinks and text assets still name the old fares ($111, $199, $51, $92, $22, $34, read Nov 21). Every ad is paused since Nov 19; they need the new fares before any of them runs again (Google disapproves a price the landing page does not show). Editing them is the owner's call.

Tests: `tests/unit/transfer-price-rule.spec.ts` (every hotel, trip and party: never dearer, MAPL keeps at least what it kept, 10% even through Remitly, the fall is the conversion and rounding), `blog-ride-prices.spec.ts` (no typed fare in a line about our rides; every amount in a sentence linking /transfers is a fare the card charges), `payout-fees.spec.ts`, the cash-flow view, the reminder sweep (`abandoned-cart.spec.ts`), and the pins in `transfer-pricing` and `trip-tips-emails`.

### Drive times and the 8-hour day (Nov 23 2026)

Owner, Nov 23 2026: asked for a free distance API for tour distances, then "Do it, make it perfect. There can be no mistakes" and "add it to the tour day builder so drive time and tours do not go over 8 hours. Make sure user message are perfect." Drive times are OpenStreetMap roads routed by OSRM, built once into `lib/drive-times.json`; nothing calls a map service at build or run time.

- **The table.** `scripts/build-drive-times.mts` (its header has the commands: OSRM 26.10.0's npm binaries and the Geofabrik Jamaica extract, kept outside the repo) routes every pair of points in `lib/transportation` LOCATIONS (towns, hotels, ports) and `lib/drive-points` (TOUR_SITES: Dunn's River, the Blue Hole, the Martha Brae rafting village, Rick's Cafe, Nine Mile; STOP_VENUES: all 19 food stops at their own door, five approximate on their street). Whole minutes, the mean of both directions, OSRM's car profile with no traffic; checked against Google's typical midday times from MBJ, which they sit inside. The build refuses a point more than 600 m from any road; on Nov 23 2026 every hotel and port moved onto its OpenStreetMap feature (several had been 2 to 10 km off). `tests/unit/drive-times.spec.ts` fails when a point moves or is added without building again. The data is "© OpenStreetMap contributors" (ODbL), credited in the day list; the table's provenance and the routed points are in `lib/drive-times.meta.json`, which the site never loads (the browser gets only keys and minutes, about 4.4 KB gzipped).
- **Where a drive starts.** A tour from its site when the site is known by name, else its town (`tourPoint`): Collin names no park or beach, so the ATV and zipline stay "Hanover" (Lucea), the horseback rides and tubing "Ocho Rios", the jet ski, parasailing and kayak "Montego Bay". A food stop from its door (`stopPoint`); a free-text place (a hotel in the tour emails) through LOCATIONS (`placePoint`).
- **The day (rule 4, `dayTime` in `lib/day-route`):** the tours, the food stops (`stopHoursFor`) and the drives between them along the route, each leg counted as the list prints it (`legMinutes`: nothing for the same place, else the five-minute figure). A "Full day" has its driving inside its own eight hours. The one function feeds the bar (`computeDayScore`), the day list, the cart's gate (`dayTimesByDate`, `isDayOverLimit`), the add buttons (`fitTourToDay`, refusing with `why` 'drive' or 'hours'), the stop picker and the store's `addStop` (`dayWithStop`), reordering (`canMoveItem`) and the server.
- **The server** (`app/api/checkout`) counts the tours and the drives between them in the order sent, never the stops, so it can never refuse a day the page allowed (tested for every pair of tours and every stop). Its refusal: "That day runs past 8 hours once the drives between the tours are counted. Please split the trip across separate days."
- **What the guest reads:** "6 hrs of 8 hrs", then "Tours 4 hrs · Driving 30 min · Food stops 1 hr 30 min"; every line of the day says the drive in from the line above, and those legs add up to the Driving part; a tour with no room offers "Book this instead" with "Your day is full, so this replaces it." on phones (that line wraps, never cut) and the full reason elsewhere; a stop with no room says "Your day is full" or "No room left in your 8-hour day"; a drive over an hour reads "1 hr 25 min", never "85 min".
- **Not counted: the drive from the hotel and back.** The pickup is not known while the day is built, and counting it would refuse single tours sold from far areas (Dunn's River from Negril is 8 to 10 hours door to door). The day list says so. The owner's call to change.
- **What real roads changed:** pairs the straight-line estimate let share a day are now more than the hour apart (the Martha Brae with the Ocho Rios tours, ~85 to 90 min; Montego Bay with Negril, ~90), and the Ultimate Jerk Centre at Discovery Bay, ~35 to 40 min from every tour, is no longer offered by the 30-minute stop rule.

Tests: `drive-times.spec.ts` (table integrity, sites, venues, no leg faster than a straight line at 130 km/h), `day-route.spec.ts` (rules 1 to 4, printed legs sum to the driving, server never stricter), `day-hours.spec.ts` (score, store and gate agree to the minute), `checkout-paths.spec.ts` (the real route refuses 8 hrs 20 min and takes the same tours at 8 hrs), `reel-feed.spec.ts`.

### Hotel pages Google can find (Nov 24 2026)

Search Console (the service account is a Full user on `https://mapltours.com/`) showed Google had never crawled one of the 199 `/transfers/<hotel>` pages. Nothing linked to them (the rate card's hotel names are buttons that fill the quote card), and Google had last read the sitemap on April 30. Owner, Nov 24 2026, in the question dialog: "Fix all three".

- **/transfers links every hotel page** (`components/transfers/HotelDirectory.tsx`). TransfersView renders it only when `hotelDirectory` is set, and only `app/transfers/page.tsx` sets it, so a hotel page does not list the other 198.
  - Layout: five closed `<details>` (the rate card's areas). Links run A to Z with "Other hotel or villa" last.
  - `prefetch={false}`: an open area shows up to 58 links.
  - Styles: the `.xfer-hotels` block in `globals.css`. On phones it needs `order: 9`, because `.xfer-page` reorders its sections and an unordered one jumps above the quote card.
- **The sitemap dates only blog posts**, from their `updatedAt` or `publishedAt`. Every other entry has no lastmod.
  - It used to be the build time, so each deploy claimed 290 changed pages, and Google ignores a lastmod that is always "now".
  - Do not put `new Date()` back.

Tests: `tests/unit/hotel-directory.spec.tsx` checks:
- one link per hotel page;
- every sitemap hotel URL is linked;
- the areas are closed;
- the sort order;
- only /transfers asks for the list;
- lastmod appears only on blog posts.

### Hotel pages: the quote card first (Dec 5 2026)

Owner, Dec 5 2026: "On the individual transfers page, there might be too many words at the top", then in the question dialog "Yes, make them perfect with sentinel". A hotel page had two h1s (its own and the /transfers hero's) and about 150 words before the quote card, which started below the first screen on phones and at 948px on a 1440x900 laptop.

- **One top, then the card.** `TransfersView` takes `hotel` (built by `hotelIntroFor` in `lib/hotel-intro.ts`). It then renders `HotelTop` (`components/transfers/HotelIntro.tsx`: breadcrumb, the one h1, one fare sentence, a reopening still ahead as a pill) in place of the generic hero, the quote card next with the hotel chosen, and `HotelDetails` under the card (the party-size rule, fare locked and flight tracked, the hotel's parish and zone, the trust strip on desktop). The popular routes move below.
- **Nothing the page said is lost:** the old paragraph's facts are under the card, for guests, Google and AI answers alike.
- **The phone booking bar** reads "Round-trip · 1 guest": no "Zone A" (the rate card's word) and no "passenger", so it stays whole at 360px.
- **Measured:** the card starts at 361px on phones and 472px at 1440x900; one h1; every control in the first 1,100px at least 44px; worst contrast 8.16:1. Sentinel target "MAPL Tours Jamaica hotel transfer pages (/transfers/<hotel>, e.g. breathless-montego-bay): hotel top + booking card first": 87, then 88.

Tests: `transfer-resort-page.spec.tsx` (every hotel: the page hands the card exactly its intro, the fare sentence, the party-size rule, the reopening only when ahead, no stray punctuation or em dash).

### Airport transfers by town (Dec 8 2026)

ChatGPT Business showed 886 mentions of the site and 57 clicks in 28 days, its top topics "travel routes, schedules and fares". Travellers ask how to get from Montego Bay airport to a town and what it costs; the site had a page per hotel and none per town. Owner, Dec 8 2026, in the question dialog: "Town pages (Recommended), Link hotel pages in llms.txt, Prepare the ChatGPT app, Ask guests for Google reviews, Use sentinel to make everything 100/100 and award winning. There can be no mistakes".

- **Seven pages,** `/transfers/to/<town>` (`app/transfers/to/[town]/page.tsx`, static, `dynamicParams` false; `/transfers/to` alone redirects to /transfers): negril, lucea, montego-bay, falmouth, runaway-bay, ocho-rios, south-coast. A town is the tour pickup area (`zoneOfDestination`, the resolver checkout uses) plus the south coast (zone E in St. Elizabeth or Westmoreland). GoldenEye and the St. Mary row are in no town on purpose; `transfer-towns.spec.tsx` fails when a new hotel lands in none, so each is placed deliberately.
- **Nothing is typed.** Fares are `getTransferPrice` (checkout's own), the drive is the rate card's zone range (`ZONES[zone].duration`; a town with hotels in a farther zone says "to most hotels, up to N minutes to the farthest"), the cancellation line is computed from `ADMIN_CHARGE_RATE`, and the shared ride sentences are `RIDE_FACTS` (lib/airport-transfers-content), which the hotel pages print too. All of it is in `lib/transfer-towns.ts`.
- **A town page books nothing.** Every hotel row links to `/transfers/<hotel>`, whose quote card books it. Checkout, Stripe and the webhook never see a town.
- **The page, short and answer-first (rebuilt the same day; owner: "the towns pages look boring long and not award winning and intuitive"):** the route as the heading; the fare most of the town's hotels pay as large numerals under an eyebrow that says how many ("Every hotel here", or "Most hotels here (47 of 58)", `townUsualFare`); one filled action, the site's dark pill "Find your hotel"; three reassurances (flight tracked, met at arrivals, the refund line computed from `ADMIN_CHARGE_RATE`, "within 48 hours of booking", never shortened); and a map. Then "Where are you staying?" with the hotels, "How the ride goes" in three steps, the questions as a native accordion (the price question open), and the other towns.
- **The map** (`components/transfers/TownMap.tsx`, geometry in `lib/jamaica-map.ts`): Jamaica's coast from real coordinates, the airport, every town as a dot, and the road from MBJ to this town drawn once on load (off under reduced motion). Only MBJ and the town are named, so labels never meet; a caption gives the route and the drive (`townDriveShort`). It is one `role="img"` named by the route and drive. `town-map.spec.tsx` holds every town, the airport and every road waypoint on land and each town within 3 km of its OpenStreetMap point (Negril 6, its dot is on Seven Mile Beach). No photos: there is no honest own photo of every town.
- **The list** (`components/transfers/TownHotelList.tsx`): compact whole-row links, names without the town's own suffix (`shortHotelName`: "Banana Shout Resort" on the Negril page; ", Green Island" and "(Whitehouse)" stay), A to Z, "Any other hotel or villa" last; fares on each row only where they differ ("$49 / $87", read out in full); a search from 11 hotels, named by the "Where are you staying?" heading (accent-insensitive, live count, Clear); nine rows then "Show all N hotels", which hands focus to the first revealed row; every row is in the server's HTML, and without JavaScript every row shows.
- **The ways in:** /transfers's directory has a "By town" row (`townLinks()`, worked out on the server and passed through TransfersView, so the client bundle never loads the town rules); every hotel page in a town links "Every hotel we drive to in <town>, with its fare"; the sitemap; llms.txt's "Airport transfers by town" section, and every hotel row in llms.txt is now a link to its page.
- **Structured data:** one `@graph` per page: TaxiService (AggregateOffer, an Offer per hotel with its url, PreOrder for a reopening), FAQPage (the seven questions on the page, word for word), BreadcrumbList.
- **Styles:** the `.town-*` block in `globals.css` (`--town-edge` is the field edge, 3.97:1) and `.xfer-towns`. `html:has(.town-page)` carries a scroll padding so keyboard focus always clears the fixed header.
- **Measured Dec 8 2026, after the rebuild:** axe 0 in Chromium and WebKit at 320/360/390/768/1440; targets 44px and 8px apart; contrast 7.76:1 minimum; layout viewport equal to the device width; 0 of 80 focus stops under the header; map labels never overlap or leave the map on any town at 390 or 1440. About 3,700px of content on a phone (9,400 in the first version). Sentinel: first version 83, 86, adjudicated 84; rebuilt 87. What holds it under 90 is honest: no reviews and no own town photography yet.

- **Review requests ask for Google first** (owner, Dec 8 2026, "Ship it", after a preview to contact@): the day-after email's button is `GOOGLE_REVIEW_URL` (https://g.page/r/CatyEFUEv0xHEAE/review, the Business Profile's own link; the Places API does not find the business by name), with one line under it for Tripadvisor ("Prefer Tripadvisor? Write it there instead."). The rest of the letter is unchanged; nothing is offered for a review and everyone is asked, which Google's rules require as Tripadvisor's do (`review-request-email.spec.tsx`).

Tests: `transfer-towns.spec.tsx` (membership, fares and drives against the card, the usual fare, short names, the search, every page's rows, FAQ and structured data, no typed fare, the house rules, the links in), `town-map.spec.tsx`, and the town and hotel cases in `hotel-directory`, `transfer-resort-page` and `llms-transfer-rates`.

### Sign-in emails through Resend, branded (Dec 5 to 6 2026)

Supabase had no mail server of its own, so its built-in mailer refused every address outside the Supabase team, two an hour: guests' sign-up confirmations, password resets and email claims most likely never arrived. Owner, Dec 5 2026 (question dialog): "Yes, set it up", then "Yes, brand them" and "the emails are good".

- **The mail server** is Resend (`smtp.resend.com`, port 465) with a key that can only send, only from mapltours.com, sender "MAPL Tours Jamaica <contact@mapltours.com>", 30 emails an hour.
- **The three emails** (sign-up confirmation, sign-in link, password reset) are `emails/AuthEmail.tsx`, in the guest letterhead: the address named above the button, an outcome-worded button, and under it the two facts that decide whether the link works (open it in the browser that asked for it, because sign-in is the PKCE flow; it works once, within `LINK_LIFETIME_HOURS`).
- **They live in the repo**, not only in the Supabase dashboard: `npx tsx scripts/build-auth-emails.mts` renders them into `supabase/templates`, and `--upload` puts them on the project. The upload refuses without a mail server or when Supabase's `mailer_otp_exp` differs from the copy, and reads each one back. Sentinel 88, then 92; both gates measured clear.
- **No NUL in a template:** rendered outside Next, React Email's hidden preview line carries two NUL characters, and Supabase keeps templates in Postgres, which refuses them with only "failed to update Auth config". The build strips them; a test guards it.
- `emails/_Layout.tsx` gained an opt-in `headStyles` prop (hover and focus states) and section classes (`mapl-brand`, `mapl-foot`); an email that passes neither renders as before.

Tests: `auth-emails.spec.tsx` (the files are the current render, the template fields, no NUL, the live site and inbox, the house rules).

### Google sign-in is Google's own button (Dec 12 2026)

Owner, Dec 12 2026, of Google's window reading "to continue to eybeezhvuokziyczkkkl.supabase.co": "this needs to be the site domain here". Done as on the Dominican site: `components/GoogleSignInButton` (Google Identity Services, popup) hands Google's ID token to Supabase (`signInWithIdToken`, with a nonce: raw to Supabase, SHA-256 hex to Google) in all five places (guest login, admin, driver portal, referrals, and the referral payout re-check). Google's window now reads "to continue to mapltours.com".

- **Never sign in with Google through `signInWithOAuth` again:** it brings Supabase's address back (`google-sign-in.spec` refuses it anywhere).
- **The client is the same Google web client Supabase holds** (public, `lib/google-sign-in`), so guests keep their accounts. Google draws the button only on an address listed for that client: `https://mapltours.com` is (www forwards there). `localhost` and `mapltours.netlify.app` are not; to use Google on a dev server, add its address in Google Cloud Console, or sign in with email.
- The button is Google's design (a 44px pill); it cannot be restyled.

### A place not on the rate card, priced as the nearest hotel (Nov 28 2026)

Owner, Nov 28 2026: "When someone can not find their hotel and they choose to contact us, can their transfer be priced when they enter their location and be able to check out", "there can be no mistakes to the booking flow, money flow or webhooks". In the question dialog: "Nearest hotel via Google" (Google finds the place; the guest pays the nearest listed hotel's fare within a few km, else asks for a price), and for the edges "Green Island = Negril" (Green Island villas pay the Negril fare; Whitehouse, Bluefields, Belmont and Savanna-la-Mar go to "Ask for a price", and the search stops offering the Negril fare there).

Pieces:
- `lib/transfer-points.json`: a checked map point for 138 of the 191 rate-card hotels (OpenStreetMap, ODbL; sources and the 53 left out, each with its reason, in `lib/transfer-points.meta.json`, which the site never loads). Every hotel was matched by name within its own town and read by hand. A hotel without a point is not used as a price reference (it is still booked by name, as before).
- `lib/unlisted-place.ts` (the browser's part: the shape of a place on a cart line, the words), `lib/unlisted-place-server.ts` (the points, the nearest hotel, the signature), `lib/places-lookup.ts` (Google Places API (New): Autocomplete and Place Details, Jamaica only, server only).
- `app/api/places/search` and `app/api/places/quote` (read-only, this site's own pages only via `lib/same-site`, 60 and 20 a minute per IP).
- `components/transfers/PlaceFinder.tsx` ("Find where you're staying", in the quote card's "I don't see my hotel"; styles: the `.pf-*` block and `.gmp-attr`). Too far, off the island, or Google down: the hand-priced request (`UnlistedHotelPanel`), filled in with what was picked.
- Migration `047_unlisted_places.sql`: `booking_items.place_id`, `priced_as`, `place_distance_m`, and `replace_booking_items` (046's plus the three columns).

Rules, enforced in code:
- **A place ride IS a rate-card ride.** The line's `destinationId` is the nearest hotel; the checkout prices, checks the amount to the cent, applies codes and gift cards, mints the intent and stores `subtotal` exactly as for that hotel, so the webhook and the Wise job pay Collin that hotel's rate. Nothing is ever priced from the place.
- **Within 3 km, straight line** (`PLACE_MAX_DISTANCE_M`), else by hand. Ties at one spot go to the dearer fare, then the id. `NOT_A_PRICE_REFERENCE` leaves out Sandals South Coast (the south coast is by request). Green Island resolves through the Princess resorts (Negril fare); the search's `AREA_WORDS` no longer offers the Negril villa row for Whitehouse, Bluefields or Belmont, and "green island" offers the Negril one (`NAME_ALIASES`).
- **The signature.** The quote route signs what Google said (place id, name, address, coordinates to 5 decimals, 30 days: as long as Google lets coordinates be kept) with the cart reminders' key under `unlisted-place:v1:` (no new variable). The checkout requires `place` to be exactly `{ token }`, verifies it, and works the nearest hotel out again from the signed coordinates: it must be the very hotel being priced. Anything else answers 400 `placeStale` with one sentence (`PLACE_STALE_MESSAGE`) and books nothing.
- **Where the driver goes.** The booking's `pickup`/`dropoff` and the item's title, `destination` and `hotel` name the place ("Villa Serenity, West End Road, Negril"), so every email, the dispatch console, the driver portal, the calendar and the travel party read it. "Map to hotel" opens the exact Google place (`query_place_id`); the dispatch console says "Not on the rate card: priced as ... away". A ride without a place is stored exactly as before (no new keys).
- **Identity.** The cart hash appends `:place=<id>` only for a verified place (a `placeId` the request sends is overwritten), so every other cart hashes as before, two villas priced as one hotel are two rides, and the same villa reuses its pending row. The place is in the page's order key, so a changed place supersedes.
- **The cart never books the hotel instead.** `addQuote` refuses a place not priced as the quote's hotel; another hotel drops the place; a saved place that does not look right drops the whole line on reload.
- **Never public, never analytics, never Stripe.** The "Latest booking" line and the server GA4 purchase name only rate-card hotels and the airport; client events carry the hotel; the intent's `summary` says "Near <hotel>".
- **Google's terms.** "Google Maps" (`.gmp-attr`, `translate="no"`, #5E5E5E) under the suggestions and wherever the picked place shows; no map is drawn. Nothing from Google is cached beyond the booking itself and the 30-day token. Google says business names and addresses should not be stored: the booking keeps the guest's chosen place so the driver can find it (the owner's call; the place id alone is the strict reading).

Agents are unchanged: the WebMCP and `/mcp` tools, `/book` links and agent payments know only rate-card ids (an agent can still choose an area's "Other hotel or villa" row).

**The Google key (set up Nov 29 2026, on the owner's "Can you do this for me?"):**
- It is `mapl-place-finder` in the Google Cloud project `mapl-tours`, the service account's own project. Billing is active there and Places API (New) is enabled.
- It may call only `AutocompletePlaces` and `GetPlace` on places.googleapis.com. Text search, nearby search and photos answer 403 (checked).
  - So the older `/api/places/photo` route, which reads the same variable, answers 502 and bills nothing.
  - Photos or ratings (`lib/google-places.ts`, unused) would need a different key, and a tighter allowlist on that route first.
- The cost ceiling is Google's default daily limit on the project: 100 autocomplete and 100 place-details requests a day, which stays inside the free monthly allowance. Past it the panel offers the hand-priced request.
- `GOOGLE_PLACES_API_KEY` is on Netlify as a secret, production context only (as `WISE_API_TOKEN`), and in `.env.local`.
- The project's other key, "Maps Platform API Key" (Google's setup default, Aug 16 2026, every Maps API, no application restriction), is set on no Netlify site and appears in no file.

**Go-live order:** apply 047 and check `information_schema` and the function body; walk it on the dev server with the real key (search, priced, too far; never complete checkout; done Nov 29 2026 at 390 and 1440 with real Google: Sea Splash Resort priced as Coral Seas Beach Resort, 590 m, $194 round trip; Mandeville too far, 32.3 km); then deploy. Without the key the panel says the map is down and offers the hand-priced request, so a deploy before the key breaks nothing.

Tests: `unlisted-place.spec.ts` (the points file, the zone bands, the 3 km line, Green Island, the south coast, the signature, the words), `places-routes.spec.ts` (both routes over a fake Google), the place block in `transfers-checkout-paths.spec.ts` (the real route: priced and paid out as the hotel, stored names, the hash, ten refusals that book nothing), `transfers-cart-place.spec.ts`, `transfers-activity.spec.ts`, and cases in `transfer-cart-hash`, `ga4-server`, `booking-items-fallback` and `driver-dashboard-legs`. Migration 047 was checked in PGlite 0.2.17 (31 checks: twice-safe; every column 046 writes identical; bad values null, never a failed write; service role only). Walked at 390 and 1440 with Google's answers faked in the browser.

### The suggested pickup for the flight home allows for the drive (Nov 30 2026)

Checkout used to suggest a hotel pickup 3½ hours before the flight home, whatever the hotel. Ocho Rios is about 1 hr 50 min from MBJ, so those guests reached the airport with under 2 hours to spare. On Nov 29 2026 the owner was asked, in the question dialog, whether the suggestion should allow for the real drive. The answer: "Allow for the drive".

The suggestion is now the longer of 3½ hours and the zone's drive plus 2½ hours at the airport:

| Zones | Suggested pickup |
|---|---|
| A, B, C | 3½ hours before the flight |
| D, Negril & Runaway Bay | 4 hours |
| E, Ocho Rios & South Coast | 4½ hours |

The zone's drive is the top of the range the rate card shows guests (`ZoneInfo.driveMaxMin`, which the test holds to `duration`).

Rules, enforced in code:
- **One function decides it.** `zonePickupLeadMin` and `pickupLeadMinFor` (lib/airport-transfers) are built on `pickupLeadForDrive` (lib/booking-window). Everything else reads them:
  - checkout's suggestion and its words;
  - the server's record of it (`departure_pickup_calculated_at`, lib/ride-times);
  - the agent tools: `check_transfer_timing` takes an optional `destination`, and `start_transfer_booking` and the quotes use the hotel;
  - the transfers FAQ;
  - the dispatch and driver-portal flight checks, which turn red below the ride's lead (read from `booking_items.zone`);
  - the fleet manager's "Change pickup time" suggestion.
- **An old suggestion moves; a chosen time never does.** When checkout opens, a pickup still at the old 3½-hour suggestion (from a cart or booking link made before) moves to the hotel's lead (`rederivedPickup`). A pickup the guest set with Adjust never moves (`pickupChosen`, kept in the browser only).
- **Paid bookings keep their booked pickup**, and a guest can still choose any time.

Tests: `pickup-lead.spec.ts`, plus cases in:
- `checkout-form`, `ride-times`, `webmcp-tools`;
- `transfers-checkout-paths` (the real route);
- `agent-pay` and `mcp-endpoint`.

Walked at 390 and 1440 on the dev server.

### Tours priced from where the guest is staying (Nov 30 2026)

No tour had ever been paid for. Since Sept 1, 2026, about 194 people viewed a tour and 39 added one (team included). Only 2 real guests ever completed their details (Aug 17, Oct 2), and neither paid. Every tour page printed the tour's cheapest area as its price: "From $228" for Dunn's River is the Ocho Rios price. Yet 16 of the 18 paid ride guests stayed elsewhere, where the same tour costs a couple $264 to $478. They learned that only at checkout, after picking from a list that left out their hotel.

The owner's words, Nov 30 2026: "No, I do not want to use AI, just use something more easy", then "Set it based on location". Asked how the site should learn the area, they answered "What is best? I do not want it to be annoying".

Pieces:
- `lib/stay-area.ts`: the shown price, nearest-first order, the words, and the sheet's store.
- `lib/use-stay-zone.ts`.
- `lib/area-pickups.ts`.
- `components/AreaSheet.tsx`, mounted once in `LayoutShell`, loaded lazily.
- `components/StayLine.tsx`.
- The cart's `stayArea`.
- Styles: the `.area-sheet` and `.stay-line` blocks.

Rules, enforced in code:
- **Asked once, at the moment it matters.** `addTourToTrip` and `addPackageToTrip` return `'asking'` for a tour priced by area when no area is known. They open "Where are you staying?": six areas, each with this tour's price from there. One tap remembers the area and finishes the add (`onLater` only reports the result).
  - **The add never depends on `onLater`.** The tour cards (`ExpCard`) and the phone rail (`MobileShort`) pass none. `areaGate` wrote the resume as `opts.onLater?.(resume())`, and an optional call never evaluates its argument when there is no function, so from Nov 30 2026 until the fix shipped (found and fixed Dec 10 2026) a guest who chose an area there got no tour and not a word. It is now `const result = resume(); opts.onLater?.(result)`: the add runs first, the caller hears after.
  - Never asked when a page opens.
  - Never the phone's location.
  - Never for a tour with one price everywhere.
- **Where the area comes from:** a ride in the ride cart (its hotel's area, loaded after the page) or a chosen checkout pickup (checkout writes its zone back). Choosing an area clears a checkout pickup in another area. `clearCart` keeps the area.
- **Every page shows that area's own price, with no "From"** (`shownPrice`, `useStayZone`): the reel and its desktop panel, the explore cards, the details and clips sheets, home, and the cart drawer.
  - Under the reel's price, `StayLine` reads "Staying in Montego Bay · Change", or before an answer the honest range, "$228 to $478 by where you stay · See your price". Its 44px target sits 20px under the price row so it never overlaps Add to Trip.
  - A tour not booked online from the area says so and offers "Get a price" (an email); its add is refused with a notice.
- **/explore's menu asks where the guest is staying** in place of the old tour-parish filter, and lists tours nearest first by the day planner's road times (`orderForArea`). Tours not booked online from there come last.
- **Checkout shows; the server prices.**
  - Before a pickup is chosen, the page shows the area's price (`shownCheckoutZone`).
  - With a pickup chosen, the shown zone IS the pickup's zone. Nothing is sent without a pickup, so every request body and the server's price are unchanged.
  - The pickup list opens with every hotel we know in that area (`areaPickups`: the tour list's places plus the ride rate card's hotels, one spelling each). Each one resolves to that area through `zoneOfPickup`, as the server resolves it.
  - "Other hotel or villa" starts on the guest's area.
- **The sheet** says what the tap does ("Tap your area to add it at that price.") and "Nothing is charged until you pay at checkout." All its text is 16px. The rows are 48px, 8px apart, with a #857F75 edge (3.97:1, WCAG 1.4.11). The guest's area is `aria-current` with hidden "(where you are staying)", never `aria-pressed` (the rows act, they do not toggle). It fits a 360x640 phone without scrolling.
- **Events:** `tour_area_add`, `tour_area_change` and `tour_area_explore` (GA4, through the consent gate).

Tests:
- `stay-area.spec.ts`: the prices, the question, the cart, checkout's shown zone, every area's pickup list against the server's resolver, the order, and the add finishing for a caller that passes no `onLater` (a tour, a swap in the day's place, a not-sold area, a ready-made day; four deliberate breakages of `areaGate` were each caught on Dec 10 2026).
- The stored-area cases in `cart-stored-shapes.spec.ts`.

- The rate-card-only hotels of every area through the real route (`checkout-paths.spec.ts`): priced from that area, charged exactly, stored as chosen.

Walked on the dev server at 320 to 1440: the reel, the sheet, the home day, /explore, checkout, and Rick's Cafe from Ocho Rios. Measured there:
- the stay line's contrast over live video frames: 12.1:1 worst;
- keyboard: title on open, then Close and the six areas, Escape back to Add to Trip;
- the layout viewport equals the device width at 320, 360, 390 and 768;
- no overflow.

Sentinel, target "https://mapltours.com/experience/dunns-river-falls-climb (Where are you staying? sheet and area price)": 84, 88, then 88. The mobile and accessibility gates are clear. What holds it under 90: no reviews to show beside the price, the reel overlay's inherited density, and no exit motion.

Not changed: the reel order, the auto-picked date (two weeks out), the default party of 1, and translations of the new words (they fall back to English).

### Full hotel names in the ride search, and the airline hint (Dec 2 2026)

Two paid rides on Dec 1 2026 showed two gaps; the owner chose to fix both in the question dialog ("Both").

- **A full name from a booking finds the row.** `searchDestinations` (lib/airport-transfers) has a last pass that runs only when the others find nothing. It matches a row whose own name is inside what was typed:
  - Filler, the row's bracketed note and the joiners "by" and "on" are left out of the name. Town words in it may be left out by the guest.
  - At least two of the name's words must be typed, one of them of three letters or more and not a town word.
  - A place the guest names (`PLACE_NAMES`, ours or not) must be the row's own.
  - Only the best rows are kept: the most of the row's own words typed, then town words, then the share of the name.
  - On Dec 1, "Royalton Negril, An Autograph Collection All-Inclusive Resort" found nothing, and the guest priced her ride through the map instead (MAPL-774CFC0E, the same fare).
  - The same search feeds the ride page, the tour pickup list, the fare tables and the agents' `find_transfer_destination`.
  - `transfer-destinations.spec.ts` tries every row under three booking-site suffixes (the row first or nothing) and with another town appended (nothing).
- **The airline hint.** A flight number of digits only ("1462") is accepted, but nobody can follow it for delays (7 of the 36 flight numbers on paid rides up to Dec 1 2026).
  - Once the guest leaves the field, the ride checkout's hint under it reads "Add the airline's code too, like AA or B6." (`AIRLINE_HINT` and `flightLacksAirline` in lib/checkout-form; TextField's `hintTone="nudge"`).
  - It is never an error and never part of `validateTransferForm`. Pay, the server and the agent tools are unchanged.
  - Tests: `checkout-form.spec.ts`.

### The ride checkout asks "How many people are riding?" (Dec 21 2026)

A guest paid for MAPL-6A9354D9, a party of 2, with the default of 1 passenger, and wrote that she could not find where to say how many were coming. The control was there (the quote card and the first card of checkout, defaulting to 1), but "Same fare for 1 to 4" beside it can read as "this does not matter", and the hotel page's sticky "Book · $173.00" bar goes straight to checkout with "1 guest" as its only cue (which path she took is not known). The fare is flat for 1 to 4, so nothing was owed either way; the booking was fixed by hand (`passengers` 1 to 2 and the two calendar events, see the memory note on changing a paid ride).

- **The checkout row is a question** (`components/transfers/one-page/OnePageTransfersCheckout.tsx`): "How many people are riding?", with no fare line beside it up to 4. From 5 it still says "Priced per person from 5", because that one changes the price. The quote card on /transfers is unchanged.
- **The row wraps.** The question is longer than the old one word, so below about 375px the stepper drops under it (measured: at 320 it was squeezed into a 70px column and ran to five lines). Beside it from 390 up. Stepper at least 44px, no overflow at 320, 360, 390, 412 or 1440.
- **The stepper's name is the words on screen.** `Stepper` (`components/checkout/one-page/fields.tsx`) takes an optional `labelledBy`: the group is then named by the visible question (WCAG 2.5.3) and its buttons stay "Fewer passengers" and "More passengers". The tour checkout's "Guests" stepper passes none and is unchanged. Tested in `stepper-names.spec.tsx`.
- **Nothing on the money path moved:** the same `reviseItem(item.id, { passengers })`, the same request bodies, the same order key.
- **Known, not changed:** at 5 passengers the line "Private vehicle, priced per person" is long enough to push "Change hotel" onto a second line at 390, which moves the stepper down 49px under the guest's thumb (the line is older than this change).

### The tour reel no longer crashes when the clips cannot be read (Dec 21 2026)

The Bahamas site (forked from the Dominican site, itself from this one) found that a tour reel crashed to "We hit an unexpected error" at the first swipe whenever the guest clips had not loaded or could not be read. The same two lines were here. Owner, Dec 21 2026: "reproduce it then fix Jamaica".

- **Reproduced first** on the dev server, iPhone 13 in Chrome, `/experience/dunns-river-falls-climb`, the clips' database requests blocked: the first scroll to the next reel crashed the page, with 9 "Maximum update depth exceeded" errors. With the clips loading it did not. After the fix, the same run advances to the next reel with none.
- **The cause is two things together.** `useApprovedClips` and `useExperienceVideos` returned a fresh `[]` on every render while there was no data, so the feed's `entries` was rebuilt on every render; and the layout effect that keeps the reel on screen ran on `[entries]`, so at the first swipe it moved the guest back to the old reel, which moved them forward again, for ever.
- **The fix:** one shared empty list (`NO_VIDEOS`, `lib/tour-videos.ts`), and the effect keyed to which reels are in the feed (`feedKeys`, `components/ExperienceDetail.tsx`). A feed rebuilt with the same reels moves nothing. Checked that the effect still does its job: with the clips delayed 4 s, a guest on the last of the 14 reels (Rick's Cafe) was still on Rick's Cafe, now the 17th of 18, after four clips landed in the feed.
- **Never write `data ?? []` in a hook whose result feeds a `useMemo` or an effect.** Use a module constant.
- **Test:** `clip-list-stable.spec.tsx` (both parts; each fails on the old code). The crash itself needs a browser, so the reproduction is a script, not a test: block `*.supabase.co`, open a tour, scroll the feed one reel.
- **The Dominican Republic site still has it** (its `lib/tour-videos.ts` and `ExperienceDetail`), as far as the Bahamas notes say; not checked here.

### "Full policy" opens the cancellation policy in a popup, not a new tab (Dec 21 2026)

Owner, Dec 21 2026: "When someone clicks Full policy, show the policy as a popup and not redirect to a new page". The link under a tour's price (the reel's desktop panel, `DesktopTourPanel` in `components/ExperienceDetail.tsx`, and the tour details dialog, `components/TourDetailsSheet.tsx`) opened `/terms` in a new tab, which takes a guest who is choosing a tour off the tour.

- **`components/PolicyLink.tsx`** is a button (`aria-haspopup="dialog"`, no address) that opens the checkout's own popup: `LegalModal kind="terms" answer="cancellation"`, the plain-language answer pinned over the Terms, opened on clause 3. The sentence around it does not move (measured against the old link: same paragraph size, link position, font, colour and underline).
- **Portaled to `<body>` and lifted above the details dialog.** The details dialog is portaled at `zIndex: 2200`; `LegalModal`'s own layers (1000 and 1001) are pinned by `consent-wiring.spec` and shared with both checkouts and the payment panel, so `LegalModal` was not changed. `PolicyLink` wraps it in a stacking context at `POLICY_LAYER` (2250: above the details dialog, below the trip notice at 2300), and the test holds that ordering.
- **Layers close one at a time.** The focus trap stacks: Escape closes the popup alone and the details dialog stays; focus goes back to the "Full policy" button; a click inside the popup is stopped before it reaches the reel's or the dialog's handlers (the wrapper's `stopPropagation`). Do not stop `keydown` there: the trap listens on `document`.
- **Checked in Chrome** at 1440 and on an iPhone 13 profile (26 checks): opens in place with no new tab and an unchanged address, above the reel and above the details dialog, on the cancellation clause, Escape and a click on the dimmed area close it, focus returns.
- **Tests:** `policy-link.spec.tsx` (a button with no href or target, both places use it and neither keeps the `/terms` anchor, the portal and click containment, the layer order).
- **Not changed:** the other links to `/terms` on the site (footer, checkout's own dialog, emails) and the text of the policy.

### ProfileView
- Hero banner: Jamaica-green gradient, avatar (80px, gold gradient circle), name "Alex Wanderlust", "Toronto - Member since 2024"
- Stats row: Trips (3), Parishes (4), Experiences Saved — Syne gold numbers
- Badges: `['Jamaica Verified', 'Top Reviewer', '3 Trips Completed']` as gold-tint pills
- Upcoming section: pull from `useCartStore().items`; if empty show "No upcoming trips. Start exploring!"
- Past trips: 3 hardcoded rows (Negril/Rick's Cafe, Blue Mountains/Coffee Trek, Kingston/Reggae Roots) with date + star rating
- Saved creators: 3 hardcoded (yardie.adventures, jerk.legend, roots.culture) with gradient avatar + handle + followers + "Following" ghost button

---

## UX Rules

### Feed
- `scroll-snap-stop: always` — strictly one reel at a time
- Story segments fill left-to-right as `currentIndex` increases
- Heart animation on like: apply `.animate-heart-pop` class, remove after 300ms

### Cart
- `addItem` is idempotent — calling it twice with the same experience has no effect
- Cart persists via Zustand `persist` to `localStorage` key `'mapl-cart'`
- When first item added: `ItineraryPanel` slides in (`animate-slide-right`)
- Cart badge on `LeftNav` appears/disappears reactively

### Routing
- All pages share `LeftNav` from `app/layout.tsx`
- `/checkout` full-width (no `ItineraryPanel` — it's already inside `CheckoutView`'s right column)
- After confirmed: `clearCart()` then `router.push('/')`

---

## Build Order

Build files in this sequence:

1. `lib/experiences.ts`
2. `lib/cart.ts`
3. `app/globals.css`
4. `app/layout.tsx`
5. `components/LeftNav.tsx`
6. `components/ReelCard.tsx`
7. `components/FeedView.tsx`
8. `components/ItineraryPanel.tsx`
9. `components/ExploreView.tsx`
10. `components/checkout/CheckoutView.tsx`
11. `components/ProfileView.tsx`
12. `app/page.tsx`
13. `app/explore/page.tsx`
14. `app/checkout/page.tsx`
15. `app/profile/page.tsx`

---

## Dependencies

```json
{
  "dependencies": {
    "next": "^14.2.5",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "framer-motion": "^11.3.8",
    "zustand": "^4.5.4",
    "clsx": "^2.1.1"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@types/react": "^18",
    "@types/react-dom": "^18",
    "autoprefixer": "^10",
    "postcss": "^8",
    "tailwindcss": "^3.4",
    "typescript": "^5"
  }
}
```

---

## What NOT To Do

- No Inter, Roboto, or system fonts — Syne + DM Sans only
- No purple-gradient-on-white — this is a dark app, always `var(--bg)` as base
- No `position: fixed` — use `position: sticky` or flex layouts
- No direct `localStorage` calls — only through Zustand persist
- No image placeholder CDNs (picsum, lorempixel) — use gradient + emoji system
- No `<style>` tags inside component files — styles go in `globals.css` or inline `style` props
- Don't add `overflow: hidden` to `<body>` without `height: 100dvh`
- Don't wrap Next.js `<Link>` in an `<a>` tag

---

## Brand Voice

- Tagline: **"Discover Jamaica Beyond the Resort"**
- Tone: Confident, warm, local — not a travel agency. "Your Jamaican cousin who knows everywhere."
- Copy: Short, sensory, punchy. "Jump from legendary cliffs." Not "Enjoy our cliff-diving experience."
- Currency: USD
- Empty states: always include a Jamaica emoji + short encouraging line
- After checkout: sign off with "No problem."

---

## Browser MCPs (project-scoped, in `.mcp.json`)

Three headless-browser servers ship with the repo so Claude can open the site the way a guest does. They are pre-approved in `.claude/settings.json`; first use downloads them via npx.

| Server | Use it for | Notes |
|---|---|---|
| `playwright` | Desktop (1440×900) walkthroughs, screenshots, accessibility snapshots, clicking and typing through a flow | Real Google Chrome, isolated profile, output in `.playwright-mcp/desktop/` |
| `playwright-mobile` | The same on an iPhone 13 profile. **Default to this one**; nearly every real prospect is on a phone | Output in `.playwright-mcp/mobile/` |
| `chrome-devtools` | Performance traces, Core Web Vitals, network waterfalls, console and request inspection, CPU/network throttling | Call `list_pages` first; every page tool needs a `pageId`. Use `emulate` for mobile and slow-network profiles before a trace |

Conventions that keep these safe and useful:

- **Analytics is blocked in these browsers** (gtag, GA4, Google Ads, Hotjar origins), so nothing Claude does shows up as traffic or conversions. Do not remove those blocks. If a check needs the trackers themselves, use a one-off Playwright script instead.
- **Production is read-only.** Browse, click, fill forms, but never tap "Continue to payment" on mapltours.com: it creates a pending booking, a live Stripe PaymentIntent and a recovery email. Stop at the filled details step. Flows that must create data run against the local dev server and use an `@example.com` email so `scripts/purge-test-bookings.mjs` can remove the rows.
- **Check every UI change at 390 and 1440.** Mobile first, then desktop. Look at the screenshot; do not infer from the DOM.
- **Measure, do not judge.** Contrast, tap targets, load times and layout shift come from the page (`browser_evaluate`, `performance_start_trace`), not from reading the source.
- **The `browser` agent** (`.claude/agents/browser.md`) owns these tools for delegated work: say "use the browser agent to …" or `@agent-browser …`, or spawn it with the Agent tool. It starts its own isolated copies of the three servers, so several can run in parallel without sharing a page, and a hook stops it from ever clicking into a payment step. The server args are duplicated between `.mcp.json` and the agent file on purpose; change both together.
- `/site-check` runs the standard route check; `/run` launches the app.
- The servers are pinned (`@playwright/mcp@0.0.80`, `chrome-devtools-mcp@1.8.0`). Bump deliberately, then confirm with a `browser_navigate` to the live site.

---

## ChatGPT Wallet and agents that pay in a browser (Nov 14 2026)

OpenAI launched ChatGPT Wallet on Nov 13 2026: US ChatGPT Pro subscribers, eligible US-issued credit cards, inside "dots". The agent's cloud browser fills a merchant's ordinary checkout; once the traveller approves the total with a biometric check, the card network issues a token (a card number, security code and expiry) for that one purchase, and it goes into the payment form. OpenAI's words: "ChatGPT Wallet works out of the box with existing checkout pages and payment forms. No Wallet-specific integration is required." (developers.openai.com/commerce, the Commerce Partner Playbook). Owner, Nov 14: "Make sure we are ready." Four of the eight paid bookings between Oct 15 and Nov 14 2026 came from ChatGPT.

What was checked that day, and has to stay true:
- **Nothing of ours blocks the cloud browser.** No firewall or bot rule on Netlify, nothing in `middleware.ts` looks at who is asking, neither checkout has a CAPTCHA of its own, and the rate limit is 10 a minute per IP on each checkout route. `getIp` (`lib/rate-limit.ts`) reads Netlify's connection IP and never the `Forwarded` or `Signature-Agent` headers ChatGPT adds, so they cannot be used to dodge a limit. If a firewall or bot product is ever put in front of the site, it has to let through requests signed by ChatGPT (Web Bot Auth: `Signature-Agent: "https://chatgpt.com"`, keys at chatgpt.com/.well-known/http-message-signatures-directory). OpenAI lists Akamai, Cloudflare, HUMAN and Vercel as verifying those by themselves; Netlify is not on the list.
- **Both checkouts read cleanly to an agent.** Every control has a real accessible name, the name, email and phone fields carry autocomplete hints, no account is needed, and the button reads "Pay $X". Keep it so: no field named only by its placeholder, no sign-in wall, no CAPTCHA.
- **No card is kept.** No PaymentIntent sets `setup_future_usage`. OpenAI: "Don't reuse or save that payment credential for a separate purchase."
- **llms.txt says how.** Its "For AI agents" section has a paragraph for an agent that can pay in a browser with the traveller's approval: the two checkout addresses, what each form asks for, that the total on the button is the charge, and that the tour waiver is the traveller's own to accept. `tests/unit/llms-agent-checkout.spec.ts` holds each sentence to the forms.
- **WebMCP.** ChatGPT's "site tools" are its implementation of WebMCP and use `document.modelContext.registerTool`, the call `components/WebMcpTools.tsx` already makes. They run only in the ChatGPT desktop app's built-in browser, not in the cloud browser that Wallet uses. Chrome's WebMCP is still an origin trial (Chrome 149 to 166, ending May 24 2027, as its sign-up page read on Dec 24 2026), and this site is in it (the token, below). Stripe's Payment Element registers its own WebMCP tools for filling the card form; ours never pay (rule below).
- **Stripe.** OpenAI names Stripe among the providers it is working with. Radar has a bot score, a bot risk control (Radar Pro) and an `:is_agent_initiated:` attribute. A bot rule set to block could stop an agent's purchase; that is a Dashboard setting and the owner's to look at.

Not built, and each needs the owner's word:
- **Counting these purchases.** They arrive as ordinary card payments. OpenAI says the cloud browser signs its requests (`Signature-Agent`); the two checkout routes could note that in `bookings.attribution`. It touches both routes.
- **The tour waiver.** An agent ticking the Activity Waiver for a traveller is a question for a lawyer, not for code.
- **The owner's own steps:** claim the business in ChatGPT's Business Hub (a DNS TXT record on mapltours.com, then identity verification with Persona); look at Radar's bot settings; submit the `/mcp` connector as a ChatGPT plugin (developers.openai.com/plugins). Product feeds are for physical goods and do not apply to rides and tours.

---

## WebMCP: tools the site offers to visitors' browser agents

`lib/webmcp-tools.ts` + `components/WebMcpTools.tsx` (mounted in `LayoutShell`) register seven tools with `document.modelContext` on every page, for browsers that have WebMCP (Chrome 149+ via origin trial or `chrome://flags/#enable-webmcp-testing`). Spec: https://developer.chrome.com/docs/ai/webmcp.

| Tool | Kind | What it does |
|---|---|---|
| `find_transfer_destination` | read-only | Search the 199 hotels and villas on the rate card |
| `get_transfer_quote` | read-only | Exact all-in fare, per vehicle, round trip or one way |
| `check_transfer_timing` | read-only | Applies the 12-hour rule in Jamaica time; returns the earliest bookable time; derives the hotel pickup from `departure_flight_at` |
| `start_transfer_booking` | consequential | Puts the ride and flight details in the cart and opens `/transfers/checkout`; a one-way carries only the legs its direction allows |
| `list_tours` / `get_tour` | read-only | Catalogue, details, price per party size |
| `start_tour_booking` | consequential | Puts a tour, date and party in the cart and opens `/checkout` |

Rules, enforced in code, not just described:
- No tool pays or submits a checkout. The traveller taps "Continue to payment" and completes Stripe themselves; the `start_*` tools carry `consequentialHint` so the agent confirms first.
- Prices come from the same `buildQuote` / `tourPrice` the checkout uses, so an agent can never quote a number the server will refuse.
- Errors are returned as `{ error }` objects with a next step. A thrown error reaches the agent only as "invocation failed", so nothing in `execute` throws.
- Descriptions stay under 500 characters and outputs compact (Chrome's prompt-injection guidance). Never put user-generated content in a result without `untrustedContentHint`.
- Leg times are validated to `YYYY-MM-DDTHH:MM` (Jamaica wall clock, calendar-checked) and judged against the 12-hour rule as `${value}:00Z`, so the visitor's browser timezone never changes the answer. A date-only value or a `Z`/offset suffix is an error, never stored.
- A one-way carries only the legs its direction allows (mirrors `planTransferLegs` on the server); stray fields are refused. `trip_type` is required, and so is `direction` for a one-way; unrecognised enum values are errors, not defaults.
- Tour adds go through `addTourToCart`, which uses the real store's `conflictsInCart` / `fitTourToDay`, reports refusals and evictions, and applies the date and party size to every line the way checkout does. `start_tour_booking` checks the date against `isExperienceDateBookable` first.
- Both `start_*` tools refuse while `lib/payment-lock` says a Stripe confirm is in flight (`StripePaymentPanel` mirrors its `processing` state into it).
- The tools are not registered on `/login`, `/admin` or `/driver` (`hideTools` in `LayoutShell`); the `/experience` reel is a shop and keeps them.
- Agent input is echoed back only after validation and clipped; `list_tours` returns compact rows (no per-row URL, at most 12, `more` + hint beyond that).
- The pure module is unit-tested (`tests/unit/webmcp-tools.spec.ts`) with fake cart actions AND against the real cart store; the timing tests run under UTC, Los Angeles, Berlin and Tokyo. The component only wires real stores and `router.push`.
- The two `start_*` tools call `onBookingStarted` before navigating; the component maps it to `markAgentAttribution`, which stamps the stored attribution `source: webmcp / medium: browser-agent / content: <tool>`. That flows into `bookings.attribution` at checkout, so agent-started bookings are countable in the admin. `llms.txt` lists the tools for agents that read it.

Testing: launch Chrome with `--enable-features=WebMCP` (the `browser` agent's `chrome-webmcp` server does this, with the DevTools WebMCP tool category), or install Chrome's "Model Context Tool Inspector" extension with the flag on. From a page console: `await document.modelContext.getTools()`, then `await document.modelContext.executeTool(tool, {...})` with the Tool object from that list and a plain object (Chrome 155 deprecated JSON text, and 159 refuses it). The tools arrive about a second after load: wait until `getTools()` lists all seven, or every call finds nothing.

**In Chrome's origin trial since Dec 24 2026** (the owner: "can you sign up all mapltours sites for me", then "Lets do it for the other sites"). The owner registered https://mapltours.com alone (no subdomains, no use on other sites), and its token goes with every page as an `Origin-Trial` header from `next.config.mjs` (`WEBMCP_TRIAL_TOKEN`), as on the Bahamas site, where that was proven live first; the `netlify.toml` header planned here before was never tried. An ordinary Chrome from 149 to 166 then has `document.modelContext` on mapltours.com; localhost and deploy previews, which the token does not cover, still need the switch. The token runs out on May 25 2027 (00:00 UTC) with the trial, and Chrome ignores it after that: take it out, or put in a new one if Google has extended the trial. `tests/unit/origin-trial.spec.ts` checks it as Chrome does (Google's signature, this address, the feature) and fails once it has run out: Chrome says nothing about a token it refuses, the tools just are not there.

**Since then every Chrome visitor downloads the tools' code**, a second after load. A download that fails draws nothing (`toolsOrNothing` in `lib/webmcp-ready`): thrown, it reached the root's error boundary, and the page being read turned into "Something broke on our end" (Dec 24 2026, on the live site with the file refused).

`window.originAgentCluster` is already true on production, so no `Origin-Agent-Cluster` header is needed.

---

## AI assistant connector: /mcp (Oct 2026)

`app/mcp/route.ts` serves the site's booking tools to any AI assistant as a remote MCP server (Meta's Muse, ChatGPT, Claude, Gemini, Perplexity, Copilot...). Built on the official `@modelcontextprotocol/server` v2 (pinned 2.2.0): stateless, POST only, both protocol eras (2026-07-28 and 2025-era clients through the SDK's stateless legacy fallback), no sign-in. Public docs for travellers and directory reviewers: `/connect`.

| Tool | Kind | What it does |
|---|---|---|
| `find_transfer_destination`, `get_transfer_quote`, `check_transfer_timing`, `list_tours`, `get_tour` | read-only | The WebMCP tools themselves (lib/webmcp-tools), same code and prices |
| `start_transfer_booking`, `start_tour_booking` | read-only | Return a `mapltours.com/book` link that opens checkout filled in; book and charge nothing |
| `get_booking_terms` | read-only | Pricing rules, notice, cancellation (CANCELLATION_SUMMARY), payment, contact |
| `book_and_pay_transfer` | pays | Rides only, with a Stripe Shared Payment Token; listed only when `AGENT_PAYMENTS_ENABLED=1` and never on `?via=claude` or `?via=chatgpt` |

Rules, enforced in code:
- **One source of truth.** The connector never re-implements a rule. Its booking tools run the WebMCP booking tools' own validation with actions that capture the result (`lib/agent/capture.ts`); `tests/unit/agent-connector.spec.ts` checks a 1,008-case matrix against the in-browser tool.
- **Booking links carry no personal data** (`lib/agent/booking-link.ts`): ride or tour, flights, times, party, plus `utm_source=<assistant>&utm_medium=ai_agent&utm_campaign=connector&utm_content=<tool>`. `/book` (components/agent/BookHandoff.tsx) waits for both carts to hydrate, re-checks the link (12-hour rule included), replaces the ride or starts the tour cart from the link, captures attribution and opens checkout. A stale link gets a reason and a way forward, never a silent booking.
- **Links always name https://mapltours.com** (`linkOrigin` in `lib/agent/booking-link.ts`; only a localhost dev server keeps its own origin). Behind the custom domain the function's request URL is Netlify's per-deploy host (`<deploy id>--mapltours.netlify.app`); the first deploy (Oct 2 2026) handed out links to it until this rule, and `tests/unit/mcp-endpoint.spec.ts` now connects through that host.
- **Each directory gets its own address**: `/mcp?via=muse|claude|chatgpt|gemini|perplexity|copilot|grok`; anything else reads as `mcp`. The via names the booking's source and decides whether the payment tool is listed (Claude's directory bans tools that move money; ChatGPT's requires checkout on the merchant's site).
- **Agent payments go through the real checkout.** `lib/agent/agent-pay.ts`, in order: validates the ride (capture.ts); checks the approved price to the cent; limits attempts (60 a minute per connection, 10 per connection and traveller); requires the SPT to EXIST at Stripe (`Stripe-Version: 2026-04-22.preview`) before saying anything about bookings; then refuses to book a ride that already has a booking (same cart hash, `lib/transfer-cart-hash.ts`, moved byte for byte out of the checkout route) that is paid, or pending or failed with an intent Stripe reports paid, processing or waiting on the bank (the route only de-duplicates PENDING rows, so without this a retry after a lost answer, or a second approval, charged the same ride twice); then checks the token is active, USD, allows the price and does not expire within a minute. Only then does it call `app/api/transfers/checkout` POST with the browser's body (pending row, PaymentIntent; the route never confirms), verify the intent (this booking, USD, exact amount) and confirm it once with `payment_method_data[shared_payment_granted_token]`, unless 4 s have passed since the request ARRIVED (`/mcp` stamps `x-mapl-received-at`, replacing any value a caller sends); then nothing is charged and the same call can be repeated. Stripe calls are single-try with short timeouts (confirm 3.5 s, read-back 1.5 s), so a confirm started in time is reported within Netlify's 10 s. An unclear confirm is read back and reported as what happened. The webhook flips paid and sends the emails as for any booking. Agent-paid bookings carry `dnt: '1'`, so Meta's Conversions API skips a traveller who never saw this site's privacy notice. The tool is `idempotentHint: false`. Tours are links only: the activity waiver is accepted by the traveller on the page (Meta's connector terms void connector-imposed user terms).
- **Both checkouts refuse a second intent when a declined twin has in fact paid** (`app/api/checkout` and `app/api/transfers/checkout`, the "3a-bis" sweep): a late decline webhook can mark a row failed after a retry on the same intent paid, and a new POST for the same cart used to mint a fresh payable intent. It now answers `alreadyPaid` (or 409 `paymentProcessing`) with the twin's id and drops the row it made, like the supersede block. Tested against both real routes.
- **No subscription streams** (`maxSubscriptions: 0`, `tools.listChanged: false`): nothing ever changes mid-connection, and an open stream would hold a serverless invocation for an anonymous caller.
- **Tour pickups from a link are only place names** (`pickupText`: letters, digits and `.,'&()/#-`; anything that looks like a link or an email is dropped), because they reach the checkout form and, once paid, the confirmation and operator emails.
- **Logs**: one line per tool call (`[mcp] {tool, via, ok, ms}`); never arguments.
- **Rate limit**: 240 calls a minute per IP (assistants share egress addresses); the checkout route keeps its own limit.

Payments switch: `AGENT_PAYMENTS_ENABLED=1` on Netlify, only after GO-LIVE.md section 8. MCP Registry: `mcp/server.json` (`com.mapltours/booking`), domain proof at `/.well-known/mcp-registry-auth` (public key in the route; the private key lives at `~/.config/mapltours/mcp-registry-key.pem` on the owner's Mac, never in the repo). Tests: `tests/unit/mcp-endpoint.spec.ts` (official client, both eras, against the real route), `agent-booking-link`, `agent-connector`, `agent-pay` (fake Stripe and checkout: every refusal happens before the step it guards).

## Clip phone copies: the GitHub job (Oct 31 2026)

Guest and MAPL clips (`user_tour_videos`) play phone copies (`m/<upload path>.hevc.mp4` and `.mp4`, `clipDerivativePaths` in `lib/video-rules.ts`), falling back to the upload while a clip has none. `.github/workflows/clip-copies.yml` makes them every 15 minutes with `scripts/encode-tour-clips.mjs`, because encoding needs ffmpeg and minutes of CPU that a Netlify function does not have.

- **No secret anywhere.** The job asks `/api/clip-copies` with GitHub's OIDC token; `isClipCopiesJob` (`lib/clip-copies.ts`) accepts only this repo (by id), on main, from that workflow file, scheduled or Run workflow. Renaming the workflow file, moving the repo or changing the default branch breaks it until `CLIP_COPIES_JOB` is updated. The route answers with signed upload URLs for exactly the missing copies, so the job holds no Supabase key.
- **Guest files and rows are untrusted.** Only a `video_path` shaped exactly as `uploadTourVideo` makes it (`<uid>/<experience>-<ms>.<ext>`, `trustedClipPath`) whose file is in that uploader's folder is encoded: storage-js puts the path into the signing URL unencoded, so `%2e%2e`, `?` or `#` would aim an upload outside `m/` or at another bucket. ffmpeg runs with `-format_whitelist mov,matroska -protocol_whitelist file` (a playlist named .mp4 could otherwise read local files into the copy) and without the job's env.
- **A clip that cannot be encoded** (ffmpeg refuses it, over 90 s, an encode past 10 minutes, no such file) gets `m/<path>.failed.txt`, fails that one run (GitHub emails the failure) and is skipped until the workflow is run by hand with its clip id, which also redoes a clip that has copies and goes first. A clip id is refused from a scheduled run's token. No clip starts after 25 minutes; the rest wait for the next run.
- **The Actions logs are public** (public repo): the script names clips by id only, never by storage path, because the bucket is public-read and a path would show a clip still waiting for review.
- Tests: `tests/unit/clip-copies.spec.ts` (planner, token checks with a test key, the route).

## Trip tips v2: the daily tips job (Sept 2026)

`app/api/trip-tips/route.ts`, called daily at 14:00 UTC by `netlify/functions/trip-tips-cron.mjs`, sends each Trip tips subscriber at most one tip a run, chosen by what they have booked. It replaces the Resend automation "Trip tips welcome", which stays disabled; nothing here calls Resend to change it. The rules are in `lib/trip-tips/plan.ts` (pure), the I/O in `lib/trip-tips/run.ts`, the emails in `lib/trip-tips/emails.ts`, the signed stop link in `lib/trip-tips/unsubscribe.ts`.

- **Eligibility, checked every run:** on the Resend "Trip tips" segment and not unsubscribed (checked again just before each send), HubSpot `mapl_tips` "yes", not a `TEST_EMAIL` address, no pending refund request. A paid booking whose refund was declined or approved but not settled also holds the address (it is not treated as a prospect).
- **Tracks from Supabase:** PROSPECT (p1 to p4), RIDE (r1, r2; never a tour pitch), TOUR (t1, t2), BOTH (b1, b2). Leg times go through `legInstantMs`; "N days away" is Jamaica calendar days. Services are grouped into trips (`groupTrips`: an arrival and the next departure are one stay, anything within 7 days joins it) and only the NEXT trip picks the track and fills the email, so an October tour and a December ride never share one tip. The series stops after the last service of the trip. r1, r2 and b1 need an arrival leg (the builder refuses without one); b2 with only a ride home describes that ride.
- **Cadence:** never two tips within 7 days (the tour upsell's `tour_upsell_sent` stamp counts here too), never more than 2 in 30 days, nothing within 2 days after any payment, nothing in the 2 days before a trip or while it is under way (the next trip has begun, however long ago they landed, or anything began in the last 14 days).
- **The week-before tip takes priority (owner, Sept 27 2026):** the early tips (r1, b1 by the arrival, and for b1 also the earlier of arrival and first tour; t1 by the first tour day) go only while that day is `EARLY_TIP_MIN_DAYS_AWAY` (14) or more Jamaica days away, so the 7-day gap an early tip starts can never cover the whole week-before window (days 8 to 5). Booked 9 to 13 days out, a guest gets only the week-before tip. An early tip also waits, and may never go, when sending it would fill the 2-in-30 limit on the window's last day (`crowdsWeekBefore`), which happens to a subscriber who got a prospect tip shortly before booking. A prospect tip sent within 7 days before the window (no early tip involved) can still hold the week-before tip; that is the owner's cadence rule and was left as it is. Tested day by day for every booking distance from 5 to 60 days with the cron's start time moving by minutes, and the edge days 13 and 14 under three server time zones.
- **Once only:** the ledger `trip_tips_log` (migration `033_trip_tips_log.sql`, applied to production Sept 27 2026) has one row per address and tip. The run claims the row, then sends with an idempotency key, then marks it sent. A send is `failed` (retried by a later run) only when every attempt was a definite refusal; once any attempt was ambiguous (no answer, a 5xx, a concurrent request) the outcome is unknown, the row stays `claimed` and is never resent automatically (the route logs it), because Resend's idempotency key lasts only 24 hours. r1 and b1, and r2, t2 and b2, share a slot: one sent blocks the others, also across trips.
- **The send gate:** nothing is sent unless `TRIP_TIPS_ENABLED` is exactly `1`. Otherwise every run, the cron's included, is a dry run. `?dry=1` is always dry. A dry run reads, plans and builds and writes nothing. Only an explicit `?dry=1` answers the per-address plan (masked); the cron's own runs answer and log counts only.
- **Unsubscribe:** `/api/trip-tips/unsubscribe` (GET is a confirm page and records nothing; POST from the button or a mail client's one-click records the stop as Resend `unsubscribed: true`; nothing ever lifts one). Every tip carries `List-Unsubscribe` with the https link and `mailto:contact@mapltours.com?subject=stop`, plus `List-Unsubscribe-Post`. A mailto stop reaches the contact inbox and has to be recorded by hand. The link accepts any address the job mails (`normalizeEmail`'s shape); before each send the run verifies its own link and skips the address (`unsubscribe_unverifiable`) if it would not work.
- **Facts the tips never state:** drive times from MBJ (the site gives two figures for Montego Bay and for Negril), the DRAFT tour detail fields, and anything else map-facts lists as unpublished or contradicted; see the header of `lib/trip-tips/emails.ts`.

New environment variables (Netlify, main site):

| Variable | What it is |
|---|---|
| `TIPS_SEGMENT_ID` | The bio's Resend "Trip tips" segment id (same value as on the bio site) |
| `TRIP_TIPS_SECRET` | HMAC key for the unsubscribe links. Long and random; changing it breaks every link already sent |
| `TRIP_TIPS_ENABLED` | `1` to send. Anything else, or unset, keeps every run dry |

The job also uses `CRON_SECRET`, `RESEND_API_KEY` (it must read contacts and segments, not only send) and `HUBSPOT_SERVICE_KEY`. Order to go live: apply migration 033 and confirm the table in `information_schema`, deploy (the photos must be live at `https://mapltours.com/media/email/tips/` before any tip goes), set the three variables with `TRIP_TIPS_ENABLED` unset, read a dry run (`curl -H "Authorization: Bearer $CRON_SECRET" https://mapltours.com/api/trip-tips?dry=1`), then set `TRIP_TIPS_ENABLED=1`.

**Owner's decisions on the emails (Sept 27 2026):**
- **A photo in every tip.** Email-safe JPEGs in `public/media/email/tips/` (2:1, progressive, 1120 or 1200 wide or the source's own width, never upscaled, each 100 KB or less and the coast road about 90 KB, which the test holds), cut by hand from photos the site already shows; `PHOTOS` in `lib/trip-tips/emails.ts` names each file's source and says what it shows, and `TIPS_MEDIA_BASE` is the one host constant (the preview script swaps it for the local folder). Every photo sits after the first gold button, so none moves the button on a phone, and never between a booking and the section that follows it: r1's ride photo heads "When you land", b1 has exactly one photo (the tour's own, or the coast road) under "Tour day", and t1's sits below the reply line, so the fare and the button lead. Ride and arrival tips show the ride (the /transfers hero's coast road, or the home hero's shore road); a booked-tour tip shows that tour, chosen by catalogue id in `TOUR_PHOTOS` (a new tour fails the test until its photo is chosen). Never use a listing image that is not what it is labelled: `public/media/img/189708.jpg` (a stock waterfall, not Dunn's River) and the other exclusions are listed above `PHOTOS`. Dunn's River Falls Climb has no photo of its own and gets the general one.
- **No sign-off.** "Walk good." is gone and nothing replaces it; every tip ends on its reply line ("...one of us will write back within 24 hours.").
- **No postal address.** The footer and the plain text print none, and neither does the unsubscribe page. `TRIP_TIPS_POSTAL_ADDRESS` in `lib/trip-tips/postal.ts` is `null`; setting it (one change) prints it in every tip and on the page (`tests/unit/trip-tips-postal.spec.ts`). Legal note: US CAN-SPAM (15 U.S.C. 7704(a)(5)) and Canada's CASL (SOR/2012-36 s. 2(1)(d)) require a mailing address in every commercial email, and the prospect tips (p1 to p4, which carry the JAMAICA5 code) and t1 (which prices a ride the guest has not booked) are commercial. A street address is not required: the FTC accepts a USPS-registered PO box or a private mailbox at a commercial mail receiving agency, and the CRTC (Bulletin 2012-548) counts a P.O. box, valid for 60 days after sending. A PO box or virtual mailbox set in that constant would satisfy both.

**The promise ships with the sender.** `TIPS_ON_LINE` (lib/trip-tips.ts, "The first one comes in a couple of days"), the privacy page's trip tips lines, and the bio's `TIPS_ON`, /tips "done" line, code-email tips card and `COVERS` all describe THIS job. Deploy them in the same release that sets `TRIP_TIPS_ENABLED=1` (main site first, then the bio), never before: until the job sends, "a couple of days" is a promise nobody keeps. If the copy has to ship first, hold the old strings until the first real p1 has gone out.

Tests: `tests/unit/trip-tips-{plan,run,unsubscribe,route,emails,postal}.spec.ts` (fakes only; the plan's timing tests run under UTC, Los Angeles and Tokyo). `npx tsx scripts/trip-tips-preview.mts <dir>` renders every tip for reading, photos included.

## Trip calendar and "next up" (Nov 13 2026)

Owner: "it needs to be very clear when there is an upcoming ride, maybe have a calendar available for admins and the driver." `components/schedule/TripCalendar.tsx` (the month grid, a day's trips, and the dark `NextUp` card) is on `/admin/bookings` and in the driver portal. Both read `lib/trip-schedule.ts` (pure, `tests/unit/trip-schedule.spec.ts`). Styles: the `.cal` block in `globals.css`.

Rules, enforced in code:
- **A leg is an event, a booking is not.** `scheduleFromBookings` / `scheduleFromDriver` return one event per ride LEG and per tour day, on its own Jamaica day. Only `paid` bookings are anybody's drive.
- **The Bookings list follows the same rule.** `viewOf` and `BookingCard` use `nextService(b, today)`: a round trip stays under Upcoming, leading with its drive back to the airport, until that drive has run. It used to drop into Past the day after the guest landed.
- **Jamaica time, whatever the machine's zone.** A leg's day is the first ten characters of its stored wall-clock stamp; "today" and "next" use the fixed five-hour offset. Tested under four time zones.
- **The grid is a real table** (weekday column headers), each day with trips is a button named by its whole date and what it holds, a ride is a dot and a tour a ring (shape, not colour), and it opens on the next day that has a trip.
- **The admin body is the width of the admin bar** (`.adm-wrap` has no max-width; owner, Nov 13: "I prefer the body being the same width as the header navigation"). The calendar is a sticky right rail from 1024px and sits between the next-up card and the tiles below that.
- **The pinned calendar is never taller than the window.** In the rail the card has `max-height: calc(100dvh - 32px)` and scrolls inside itself. Without that, a four-trip day on a 1280x640 laptop left its last trips below the window for good: the page scrolled, the pinned card did not, and keyboard focus landed on rows nobody could see. Check any change to the rail at a short window with the busiest day chosen.
- **Day buttons on touch screens** are 44px wide from 360px up and the weeks sit 8px apart. Two trip-days on consecutive dates are 2 to 4px apart side to side; seven 44px columns, 8px gaps and 16px gutters do not fit in a phone's width, so that one is accepted.
- **The driver portal's own design is the pre-Nov-13 one** (owner, Nov 13: "I like how the driver portal was before"; the redesign in 278078a was undone). The calendar was added to it on request; do not restyle the rest of it in a design pass.
- **Three repairs to the driver portal change nothing a driver sees** (Nov 14 2026, on the owner's word). A phone link opens the dialer in place and only web links open a new tab; the time on a paid chip is told in Jamaica's zone, in the same words as before (`paidStamp`); and each card's heading holds its header button, named by the ref and the guest, where the heading used to sit inside the `role=button` element and no screen reader found it. The header stays a `role=button` element with `tabIndex` and its key handler, not a native `<button>`: a native one was built first and measured against the old page, and it picked up the site's `h2` tracking and balanced wrapping (20px off the page's height on a phone), squared the focus ring, dropped out of Safari's Tab order and stopped the booking reference being selected in Safari. Any change to this portal is compared with the version before it to the pixel first: two preview routes with the same made-up rows, Chrome's and Safari's engines, 320 to 1440px, closed, open, focused, hovered and pressed, in a scratch copy of the repo so the preview can never be committed.
- Preview either screen with made-up rows at a temporary `app/zz-*/page.tsx`; delete it and `.next/types/app/zz-*` before committing.

## Payouts by Wise, before each trip (built Nov 15 2026, changed Nov 18 2026, LIVE Nov 19 2026)

Owner, Nov 15 2026: "This is the API for Wise, build what is needed but do not launch it". It was built to pay drivers once a month after the rides. On Nov 18 2026 the owner asked "can we follow the same payout structure as we do now? before the ride our tour", and in the question dialog chose to pay a booking made close to the ride before the ride too (as today; a payment a guest's 48-hour refund makes wrong is recovered by hand) and to build it now. Drivers are paid by hand through Remitly today (the dispatch console's "Pay driver (first half, before the pickup)" steps), and tours have no record of being paid at all. Remitly's Canadian user agreement forbids business use; Wise Business allows it, and its personal API token may fund transfers for Canadian business accounts. Since Nov 18 2026 Stripe pays the US dollars out to MAPL's Wise USD account, which is what the job pays from. Collin is paid to a US receiving account, so the payment is an ordinary US bank transfer (ACH, Wise's 0.30%), not a wire. Since Nov 23 2026 he is paid to his own Wise account instead: balance to balance, no fee, in seconds (see "Prices at 15%" above). On Nov 19 2026 the owner said "turn automatic payouts on. When automatic payouts are turned on, the payment email should also be automatically sent", and in the question dialog chose to switch on with the current API token (rotating it later) and to pay the rides Collin's drivers drive to Collin's account (every driver name maps to his recipient id in `WISE_PAYOUT_RECIPIENTS`). The same night the owner said "pause all ads and tours should be paid automatically as well": `WISE_TOUR_PAYEE=Collin`, so each paid tour booking is paid to his account before its first tour day, and gets the operator's tour notice. Nobody pays a tour by hand any more: a tour has no pay step in the console, so a hand payment would be paid again.

What exists: `lib/wise/client.ts` (the 2026Q4 API), `lib/payouts/business-days.ts` (pure: US bank days, the arrival day and the send day), `lib/payouts/plan.ts` (pure: who is owed what, and when), `lib/payouts/run.ts` (claim, quote, requirements, transfer, fund, record), `lib/payouts/store.ts` (Supabase, paged reads), `lib/payouts/webhook.ts` + `app/api/webhooks/wise` (transfer state changes), `app/api/payouts` (the run, CRON_SECRET), `netlify/functions/driver-payouts-cron.mjs` (daily 14:30 UTC, 09:30 in Jamaica), migration `038_driver_payouts.sql` (applied Nov 19 2026), `scripts/wise-recipients.mjs`, `scripts/wise-webhook-subscribe.mjs`. Go-live order: GO-LIVE.md section 10.

Rules, enforced in code:
- **Off until `WISE_PAYOUTS_ENABLED` is exactly `1`.** The cron does not even call the route while it is off; the route dry-runs (reads and plans, never calls Wise or writes). `?dry=1` always wins and answers the plan.
- **In the account the day before the trip** (owner, Nov 21 2026: "when send money to Collin make sure to account for business days, we want the transfer to arrive either the day of or day before"). The day the money should arrive (`arrivalDayFor`, `lib/payouts/business-days.ts`) is the day before the trip when the banks are open then; otherwise the day of the trip when they are open then (a Monday trip, the day after a holiday); otherwise the last bank day before (a Sunday trip: the Friday, since neither the day nor the day before is a bank day, and money is never planned to arrive after a trip). Wise puts a US-dollar bank transfer into Collin's US account two business days after the first business day on or after funding (`PAYOUT_TRANSIT_BUSINESS_DAYS`, default 2; its own estimates: funded Thu Nov 19, in the account Mon Nov 23; Fri Nov 20, Tue Nov 24; quoted Sat Nov 21, Wed Nov 25), so each part is sent that many business days before its arrival day: a Thursday trip on the Monday, a Friday trip on the Tuesday, a Saturday or Sunday trip on the Wednesday, a Monday or Tuesday trip on the Thursday before, a Wednesday trip on the Friday before. The Nov 18 design counted one business day back from the trip day, which put the Nov 21 and 22 weekend rides' money in the account on the Monday after them. Business days skip weekends and the Federal Reserve's holidays (a Sunday holiday moves to Monday, a Saturday one does not move). `PAYOUT_LEAD_BUSINESS_DAYS`, the old setting, is refused if set. A booking made after its send day is paid on the next morning's run, and arrives when the bank allows. Days are Jamaica days: a leg's day is the first ten characters of its wall-clock stamp, the run's day is Jamaica's. Tested day by day for two years at four transit times, and 20 deliberate breakages each caught (Nov 21 2026). Since Nov 23 2026 production runs with `PAYOUT_TRANSIT_BUSINESS_DAYS=0`: a payment to Collin's own Wise account lands in seconds, so each part goes on its arrival day itself.
- **A payment that arrives after its trip is told to the operations inbox.** The run reads Wise's own delivery estimate from the quote (the calendar's day when Wise gives none); a payee whose money is in the account only after one of its trips (booked late, sent late, or Wise slower than the calendar) is not a clean payment, so the operations email goes, saying "in the account by" the day and marking each such trip "in the account AFTER this trip". Every paid line in that email carries its arrival day.
- **The parts.** A ride's driver is paid the subtotal in full, by `moneyBlock` (the console's and the driver portal's figures): a round trip as two halves (`first` by the arrival's day, `second` by the departure's), a one-way as one `first`. A tour booking is one `tour` part, its subtotal (what the tour checkout stores as owed to the operator, priced from the rate card at booking time), by its first tour day, paid to `WISE_TOUR_PAYEE`. Never for a booking that is not `paid`, is refunded, or has a refund requested or approved (a declined refund is paid).
- **Nothing before `PAYOUT_FROM`.** A live run refuses to start without it (503). It is the first ride or tour day the job pays, so a ride already paid by hand on Remitly and never ticked in the console cannot be paid again. Set it to the first day nobody has paid by hand, and read the dry run first.
- **One payment per Wise account per run.** `WISE_PAYOUT_RECIPIENTS` maps names as bookings write them to Wise recipient ids; names on one id (a driver who works for Collin, the tour payee) share one payment. A name with no id is reported and never paid, unless `WISE_PAYOUT_DEFAULT_PAYEE` names a payee: then any ride whose driver has no line is paid to that payee, in its payment (since Dec 6 2026 it is Collin; owner: "All payments go to Collin for the Jamaica site"). The one rule is `driverRecipient` in `lib/payouts/plan.ts`; tours keep `WISE_TOUR_PAYEE`, and a ride with no driver name is still never paid. The reference names the booking when there is one (`MAPL Tours Jamaica BE0C1B10`, or a shorter form the route allows), and counts them when there are several.
- **Never twice.** Each part may sit in one live `driver_payout_items` row (partial unique index on booking and part); `claim_driver_payout` inserts the payout and its items all or nothing and returns null on a clash. A part the dispatch map already shows paid (`paid_first`, `paid_second`, `paid_tour`) is skipped. Each transfer carries the payout's `customerTransactionId` (Wise's idempotency key); Wise funds a transfer once (`payment.exists`). Reads are paged (PostgREST returns at most 1,000 rows a request), and a read that cannot reach its end stops the run.
- **Money already sent for a ride half comes off it, once** (owner, Nov 24 2026: "make sure the $1 is remove from his next payment", the US$1 test to Collin's new Wise account).
  - Recorded in the booking's dispatch map as `paid_first_prepaid_usd` or `paid_second_prepaid_usd`, a number of dollars and cents, with `..._prepaid_note` saying what it was. `prepaidFor` in `lib/payouts/plan.ts` reads it.
  - The job pays the half less it. A half is paid once, so the amount comes off once. When the whole half was already sent, it counts as paid.
  - The payment email shows what this payment sent and adds a row, "Sent earlier for this ride".
  - A value that is not a positive number of cents holds that payee's payment, and so does one recorded on a tour: never a guess.
  - Nov 24 2026: US$1 on MAPL-3DBA7AFF's ride to the airport (Nov 28), so the Nov 27 payment is US$143, not US$144.
- **An unknown outcome is never guessed.** Refused before money moves: `failed`, items voided, owed again next run; an unfunded transfer is cancelled first, or the payout is `needs_review`. Unknown (lost answer twice, unreadable state): `needs_review`, items stay live, and that Wise account is held until a person sets `resolved_at`. A transfer left `created` is resumed only by reading it first (recorded if Wise shows it paid, funded if still waiting).
- **MAPL pays the banks.** Quotes are for exactly what is owed, from the balance; `SWIFT_OUR` on a wire to a foreign account, a plain US bank transfer to a US one. A fee over `PAYOUT_MAX_FEE_USD` (default 40) stops it. Limits per account (`PAYOUT_MAX_PAYEE_USD`, 3000) and per run (6000) hold everybody for a person. A balance too small for a payment sends nothing and emails the inbox; the next morning tries again.
- **The balance is checked ahead, so that never happens unannounced** (owner, Dec 7 2026, after the 09:30 run could not pay US$135 for two rides for want of money: "There can never be any mistakes with this", then "Low-balance warning", and "There can be no mistake to the booking flow, money flow or webhooks").
  - After each run has paid, stamped and emailed, the route asks the planner what the runs from today through `BALANCE_LOOKAHEAD_DAYS` (3) days ahead will send: every part due by then and not paid, stamped or claimed, anything owed from before counting today (`upcomingPayouts`, `lib/payouts/balance.ts`).
  - A live run then reads the Wise US-dollar balance (`getBalances`, read only; `WISE_BALANCE_ID`, else the USD balance). When it cannot cover that, the operations inbox gets "Top up Wise: US$X more needed by <day>" (or "today"), each payment due listed by day (`balanceMessage`, `notifyBalance` in `lib/payouts/notify.ts`, once a day per message). When the balance cannot be read with money due, the email says so.
  - It never sends money and changes nothing the run did: it runs after the run, only if the run left time in the function (`BALANCE_CHECK_START_BY_MS`), and its failure is logged, never fatal. A dry run never asks Wise; its answer's `balance` still says what is due. The payout run itself (`lib/payouts/run.ts`), checkout and both webhooks are untouched. Tests: `payouts-balance.spec.ts` and the route spec (8 deliberate breakages each caught).
- **Webhooks are signed.** RSA-SHA256 over the raw body with Wise's published key for `WISE_ENV`; only this profile's, only our transfers, older events ignored. Money coming back voids the items, takes back only this payout's stamps (`_via` names the transfer) and holds that account.
- **The token lives in Netlify env and `.env.local` only** (the repo is public). The one created Nov 15 2026 was shared in a chat: rotate it before launch. Bank details live only in Wise, never in the repo.
- A live run emails `OPERATIONS_EMAIL` (OpsAlert) only when something needs a person: a payment that did not go, a hold, a refund holding a trip back, an earlier payout that changed, a trip already ticked by hand, a stamp or payment email that failed. A clean payment is announced by its own payment email, which copies that inbox (owner, Nov 20 2026: "I'm cced on the payout email to Collin so no need to send a seperate email"). Booking references and payee names only, never guest details or bank details.

- **The payment email goes with the money.** Once a payout is funded and each part stamped, the job sends each ride half the console's own "payment sent" email (`notifyDriverPaid`, now in `lib/email/driver-paid.ts`, to `DRIVER_NOTIFY_EMAIL` with ops on BCC) under the same once-only claim (`paid_first_notified` / `paid_second_notified`), so a half is announced once whether the job or a hand tick paid it. Each tour gets the tour notice (`notifyTourPaid`, `emails/TourPaid.tsx`: the amount is the booking's subtotal, each tour with its day and party, the pickup; same inbox, claim `paid_tour_notified`, key `tour-paid/<booking>`). A half someone ticked first is not emailed again; nothing is emailed for a payout that did not fund. Each email waits at most 3 s (`PAID_EMAIL_WAIT_MS`, Resend's own limit 2.5 s, key `driver-paid/<booking>/<step>`), and an email that fails, throws or hangs never changes the payout's record: the run's operations email says "the payment email did not go for N trip(s)".

Not built yet: no admin screen shows a tour's `paid_tour` (the operations email does).

Tests: `payouts-plan` (the calendar, the send day, the start date, tours, shared accounts, the settings), `payouts-run`, `payouts-route` (both routes and the cron), `payouts-store` (paged reads), `wise-client`, `wise-webhook`, `driver-paid-email` (127 tests; 21 deliberate breakages each caught on Nov 18 2026, and 21 of 22 on the payment emails on Nov 19; the one missed, a dry run wired to the mailer, cannot send because a dry run never funds). The migration was checked in PGlite (applies twice, a ride half and a tour in one claim, all or nothing, one live item per part, sums must add up, a real date, service role only).

## @mentions in tour comments (Nov 15 2026)

Owner, Nov 15 2026: a guest can tag "anyone with an account" with @ in a tour's comments; the person tagged sees it in the nav and on the profile, lands on the comment from there, and gets a branded email ("Make sure the email is branded and perfect"). A plain reply notifies nobody: "Only @tags" do. Migration `039_comment_mentions.sql` was applied to production on Nov 15 2026 and checked in `information_schema`.

Pieces: `lib/mentions.ts` (pure: tokens, the composer's rules, encoding, labels, query cleaning, `defuseLinks`), `components/comments/` (`useMentionComposer`, `MentionSuggestions`, `MentionText`), `lib/supabase/mentions.ts` (the badge count, the profile list, marking read, the email switch), `app/api/mentions/{search,notify,sweep,unsubscribe}`, `lib/mentions-server.ts` (who gets an email, the send, the stop link and page), `emails/MentionNotification.tsx`, `netlify/functions/mention-emails-cron.mjs` (every 10 minutes). Styles: the `@mentions` block in `globals.css`, colours as `--mention-*` tokens.

Rules, enforced in code:
- **A tag is a token, and the database decides it.** Stored text holds `<@uuid>`; every page renders "@Name" from `public.users` by the byline rule (`guestLabel`). The BEFORE INSERT trigger keeps only existing users, never the author, at most 5 people a comment and 30 tags per author an hour. A token past those limits becomes the person's name as plain text, one naming nobody is removed, and a comment left empty is refused (22023; the page says "Add a few words with your tag, then post."). The AFTER trigger writes one `comment_mentions` row per kept tag, so a gold "@Name" always has a row behind it. Comments have no UPDATE policy; if one is ever added, both triggers must run on update too.
- **The composer works on plain text.** "@" after a space opens a WAI-ARIA combobox list; a picked person shows as "@Ana" in the box and `encodeMentions` turns it into the token at submit. A name typed without picking stays text. Two people with one name get distinct labels in a draft (`draftLabelFor`), and the list shows "Ana B." only when two people in it share a name.
- **Search shows only what comments already show.** `/api/mentions/search` (signed in, 120 a minute) finds a guest with a handle by the handle and anyone else by the start of their name. A surname finds nobody, so the search cannot confirm that someone has an account. At most 8, people already in the thread first; never an email, a surname or a location.
- **Only the tagged guest sees a mention.** RLS lets a guest read their own rows and change `read_at` only (column grants); browsers cannot insert, delete or see the email columns. `notification_prefs.mention_emails` is own-row only and on unless switched off.
- **Emails go once, within limits, and can be stopped.** The poster's browser calls `/api/mentions/notify` (the comment's author only, keepalive) and the sweep catches what it missed. Both claim through `claim_mention_emails` (service role only): pending rows, failed ones up to 3 attempts, claims stale after 10 minutes, nothing older than 24 hours, and the sweep leaves the first minute to notify. Each send carries the Resend key `mention/<row id>`. Skipped: emails switched off, no confirmed address, 6 already sent to that person in 24 hours, the same author emailed them in the last 10 minutes, no stop secret. In-app mentions never depend on email.
- **The stop link** is an HMAC with `MENTIONS_SECRET` (set on Netlify Nov 15 2026; falls back to `TRIP_TIPS_SECRET` under its own prefix). GET is an inert confirm page; the button and a mail app's one-click POST record the stop; the profile switch turns emails back on.
- **A guest's words never carry a link out from our address.** In the email, typed web addresses and bare domains become "(link)", and a name that is a web address is not used as the author or as a tag.
- **Landing on the comment.** `/experience/<slug>?comment=<id>` (the email and the profile) fetches that comment even when it is older than the newest 50 the thread loads, opens the phone sheet, scrolls it to the middle, focuses it, washes it gold for 2.6s (opacity on a layer; static under reduced motion), marks it read, sets "Replying to" for a top-level comment without opening a phone keyboard, and removes the parameter. A deleted comment gets "That comment is no longer here."
- **The nav and the profile.** The unread count sits on the account avatar and the phone Menu button and beside Profile in both menus (their names say "N new mentions"); Profile goes to `/profile#mentions` while any are unread. The profile's Mentions section is at the top when something was unread on arrival and stays where it first appeared for the visit, so "Mark all as read" never moves it.
- **A reply is just a reply.** Reply no longer pre-fills a name that looks like a tag but is not one; "Replying to" above the box carries the context, and Cancel keeps what was typed. Like and Reply have 44x44 hit areas drawn by a layer, so the thread did not move.

Tests: `mentions.spec.ts`, `mentions-server.spec.ts` (the plan, the stop link, link defusing, the email render, the claim-and-send loop against a fake database, the stop route), `mentions-search-route.spec.ts`. The migration was checked in PGlite (39 checks: the token rule, the caps, RLS and column grants, the claim, the cascades). To walk it, use the dev server with two `delivered+<label>@resend.dev` accounts (Resend's test inbox) and delete them afterwards: a test comment is public on the live site while it exists.

## Cart reminders: three emails, then stop (Nov 15 2026)

Owner, Nov 15 2026: a second reminder 3 days after the first and a third 7 days after it; "the second abandoned cart should not send the code", the third does (JAMAICA5, chosen in the question dialog); "make sure to stop the flow of emails if the person books". All three come from the hourly job `app/api/abandoned-cart` (`netlify/functions/abandoned-cart-cron.mjs`); the steps and their rules are in `lib/cart-reminders.ts`, the follow-up email in `emails/AbandonedCartFollowUp.tsx`.

Rules, enforced in code:
- **The sequence.** 1: the first reminder, 30 minutes to 7 days after checkout was left (`recovery_email_count` 1, and `recovery_email_sent_at` is its time and stays it). 2: 72 to 120 hours after the first, no code. 3: 168 to 216 hours after the first, with JAMAICA5. Each step claims `recovery_email_count` n-1 → n atomically on a still-pending row; a refused send puts it back. Never a fourth. A step that misses its 48-hour window does not go late, and step 3 needs step 2 to have gone.
- **Booking stops it.** Steps 2 and 3 skip a guest whose inbox (`mailboxKey`) has paid for anything, tour or ride, since the cart was started; a paid cart is no longer pending and is never selected. Wider than the first reminder's rule (same kind only, unchanged). They also skip a guest who started a newer cart of the same kind, a trip under 36 hours away (`stillBookable`, the /book check a day ahead), and anything Stripe shows as paid, processing or cancelled (paid-but-pending rows are flagged for ops as before).
- **The code only where it can be used.** Step 2 never shows one, whatever it is passed. Step 3 runs `resolveCoupon` on JAMAICA5 with the cart's own base and margin (`couponBasis`: the routes' figures), so the total shown is what checkout would charge; with no usable code (used before, a code or gift card on the cart, paused, no margin) step 3 does not go. It names the code's percentage, never the dollars it takes off (owner, Nov 16 2026: "Do not show the discount amount, show the percentage"): "5% off your airport ride" in the subject, the preview, the headline and the code row, with the total after the code beside the price before it. So it goes only where the code takes that whole percentage (`takesFullPercent`); where MAPL's margin caps it lower, step 3 is skipped (`code_capped`) rather than overstate the saving. The guest types the code at checkout; pre-applying it from the link would change checkout and is the owner's call.
- **The button rebuilds the trip on any device.** A cart one link can carry (one ride, or one tour) gets a `/book` link (`followUpLink`: hotel by exact name, Jamaica wall-clock legs, flights, party, date, pickup; never a name, email or phone), tagged `utm_source=email&utm_medium=email&utm_campaign=cart_reminder&utm_content=reminder_2|3` so a booking is credited in `bookings.attribution`. Anything else opens the checkout and says it is on the device they started on.
- **Every reminder can be stopped.** All three carry "Stop these reminders" and one-click `List-Unsubscribe` (`/api/cart-reminders/stop`, HMAC of the booking id with `CART_REMINDER_SECRET`, set on Netlify Nov 15 2026; GET is an inert page, POST records). Stops live in `cart_reminder_stops` by inbox (migration 040, applied Nov 15 2026, service role only). The job sends no reminder to a listed inbox, and a run that cannot read the list sends none at all. Follow-ups never go without a stop link. No postal address is printed (the owner's standing decision; the trip tips section above has the legal note).
- **What the emails may say.** The trip first, "Nothing is charged until you pay", the three worries answered from claims the site already makes (cancellation from `CANCELLATION_SUMMARY`), the guest's name once, no urgency or scarcity, step 3 ends "This is our last note about this trip." A one-way home never says "Land, spot your name".

Tests: `abandoned-cart.spec.ts` (the real job over fake Stripe, Supabase and Resend: windows, claims, the booking stop, codes, stops, links, wording; each rule was broken on purpose on Nov 15 2026 and a test failed), `cart-reminders.spec.ts` (the steps, links, bookability, coupon basis, the stop route). Migration 040 was checked in PGlite.

## Tours paused (Nov 16 2026)

Collin, Nov 15 2026: "Can you pause on the Rasta safari tour i am going to reach out to them tomorrow and confirm the pricing"; owner, Nov 16: "Collin asked to pause it." `lib/tour-pause.ts` lists paused tours by id (today only 5, the Rasta Cultural ATV Safari). Lifting a pause is deleting its line and deploying; if the price moved, change the card at `/admin/tour-rates` first.

Rules, enforced in code:
- **A paused tour keeps its page, its rate card and its catalogue entry,** so the prices desk, blog links and old links still resolve. It leaves every list a guest browses: `singleExperiences` / `packageExperiences`, `TOUR_DESTINATIONS`, the saved list and the profile's saved rail.
- **Its own link opens on it,** first in the reel, with "Not taking bookings right now." where the price was and "See other tours" (to /explore) where Add to Trip was; the same in the desktop panel, the details sheet and the clips sheet. No price is shown for it where a guest looks (its price is what is being confirmed); the structured data says OutOfStock.
- **The cart will not take it** (`addItem`, `swapDayFor`, `addTourToTrip`, `addPackageToTrip`). A cart saved before the pause keeps the line: checkout says so on it in red, never quiet-saves, and Pay moves focus to its Remove.
- **The server refuses it.** `priceTourCart` throws `PricingError('paused')` before anything is priced, so `/api/checkout` makes no pending row and no PaymentIntent for a cart holding it, alone or beside a tour on sale. `checkout-paths.spec.ts` sets the pause list per test (a mock), so the tour-5 price pins keep running through the real route while it is paused.
- **Agents are told, never handed it:** `list_tours` leaves it out, a fuzzy search never resolves to it, `get_tour` and `start_tour_booking` naming it answer `{ error }` with a next step, `addTourToCart` refuses, a `/book` link to it is refused with a way to the others, and llms.txt neither lists nor counts it.
- **No email offers it:** `stillBookable` is false for a cart holding it, so no cart reminder goes, and `curateForStay` never picks it.

Tests: `tests/unit/tour-pause.spec.ts` (every gate above; each was broken on purpose on Nov 16 2026 and a test failed) and the paused-route block in `checkout-paths.spec.ts`.

## Saved drivers and the driver-update email (Nov 18 2026)

Owner, Nov 18 2026: "We have had a couple of situations where we have needed to send a new driver update email. Can you build a way to do that in the admin dashboard, the driver details should be stored somewhere and there should be a way to send a test email to the email address of our choice so selecting the driver should come from a dropdown", and then "the information on the email should be perfect". It replaces the hand-built updates sent on Nov 17 and Nov 18.

Pieces: migration `041_drivers.sql` (table `drivers`, service role only), `lib/drivers.ts` (a driver's fields, cleaned once), `/admin/drivers` (`components/admin/DriverRoster.tsx`, add, edit, retire, bring back), `lib/driver-update.ts` (pure: what the email says and when it may go), `lib/driver-update-send.ts` (preview, test, send), `emails/DriverUpdate.tsx` (layout only), `app/api/admin/driver-update` and `app/api/admin/drivers` (admins only), and the "Driver update email" card on each dispatch page (`components/admin/DriverUpdateCard.tsx`). The Driver + vehicle card also has "Fill from a saved driver". Styles: `.adm-mail-frame` and `.adm-du` in `globals.css`.

Rules, enforced in code:
- **No fact is typed on the day.** The day, time, flight, places, party, driver, vehicle, plate and number come from the booking and the saved driver, worded once in `buildDriverUpdate` and read line by line in `tests/unit/driver-update.spec.ts`. The template only lays them out. Flight numbers are tidied ("aa1311" reads "AA 1311"), never completed: "521" stays "521".
- **"This replaces the driver and vehicle we sent you earlier" only when it is true** (`toldBefore`): the day-of email for that ride, an earlier update, or the console's "Send confirmation to the customer" tick (its message names the driver); an arrival's details count for the ride back. Otherwise the email introduces the driver ("Your driver for your arrival today.").
- **The day is said on the Jamaica calendar:** today, tomorrow, "on Wednesday, November 25" (named once, in the headline, and in the trip card), or tonight for a flight met after midnight.
- **A send saves the driver on the booking first**, only while it is a paid transfer (a guarded update; zero rows means nothing is mailed), then emails the guest with operations, the driver inbox and that driver's own email (if saved) on BCC, under a Resend key of booking, ride and driver plus the message, so a double tap or a retry is delivered once. Then `dispatch.driver_update_<leg>_sent` and `_driver` are merged. The guest can be sent it while paid, with an email, until two hours after landing or until the hotel pickup time.
- **A test** goes to the one address typed, "[Test]" before the subject, nobody copied, nothing written. It works for any ride the email can be written for, so wording can be checked after the fact. **A preview** renders the real email in the card and writes nothing.
- **The booking has one driver for both rides** (its own `driver_*` columns). After an arrival update on a round trip, the ride back and its day-of email name the same driver until someone changes it; the confirm step says so. Per-ride drivers are not built.
- **Drivers are retired, never deleted**, and two working drivers may not share a name (payouts and the console know a booking's driver by name; the unique index backs it). Since Nov 25 2026 editing a driver moves the rides still ahead that carry the old details, after a review, and no past booking (see "Editing a saved driver").
- **Before migration 041 is applied** the dispatch page still loads; the card says the saved drivers could not be read.

Tests: `driver-update.spec.ts` (every line, the day words under the Jamaica calendar, the copy rules, the guards, the field rules) and `driver-update-send.spec.ts` (the write-then-send order, refusals before anything happens, the test and preview write nothing, both routes refuse non-admins). Screens were walked at 390 and 1440 with made-up rows.

**A new saved driver needs no setup while `WISE_PAYOUT_DEFAULT_PAYEE` is set** (Collin since Dec 6 2026, after Collin added Margret Daye in the portal and three "not set up for payment" alerts reached the office): any driver not on `WISE_PAYOUT_RECIPIENTS` is paid to Collin's account. Without it, a new driver needs a line in `WISE_PAYOUT_RECIPIENTS` (Netlify, then a redeploy, since functions read env at deploy), and a name missing from the map is held and reported, never paid (Nov 24 2026). A driver paid somewhere else than Collin still needs a line of their own.

## Travel party: each traveller gets their own copy (Nov 24 2026)

Owner, Nov 24 2026: guests should be able to add the emails of the people they travel with, each getting their own email (never CC). The owner's choices:
- In the question dialog: "After payment", "Confirmation + driver details", and the Privacy Policy sentence "Add it".
- Then: "build it, make it perfect. There can be no mistakes in the booking flow, money flow or webhooks."
- Later the same day, reversing "only the booker gets review requests": "Make sure the party members also receive review emails as well. Make the wording perfect."

Pieces:
- Migration `042_booking_party.sql`: table `booking_party`, RPC `booking_party_add`.
- `lib/travel-party.ts`: pure; the cap, the copy, and the party versions of the emails.
- `lib/travel-party-server.ts`: links, the signed stop link, reads, add/remove/stop, and every party send.
- `app/api/travel-party`: POST adds, or resends when the copy has not gone; DELETE removes.
- `app/api/travel-party/stop`: GET is an inert page; POST and one-click stop.
- `app/travel-party/page.tsx` and `components/checkout/TravelPartyCard.tsx` (styles: the `.tp-*` block).
- Emails: `emails/TravelPartyTrip.tsx` and `emails/TravelPartyCancelled.tsx`, plus a `party` prop on `TransferDayOf` and `DriverUpdate`, and a "Traveling with others?" card (`travelPartyUrl`) in `TransferConfirmed` and `BookingConfirmed`.

Rules, enforced in code:
- **After payment, never in checkout.**
  - Where the card shows:
    - on both confirmation pages for a paid booking (a pending one explains and shows no form);
    - on /travel-party, from the confirmation email's link. Its `trip_proof` goes into the `mapl_trip` cookie, kept only on that path (`keepsBookingProof`).
  - The money path is untouched. Checkout, the Stripe objects and the webhook's money logic did not change; the webhook only passes the link to the confirmation email.
- **Only the booker adds, by the confirmation's own proof** (`canSeeConfirmation`: the browser that booked or its signed-in owner).
  - A missing booking and someone else's booking get the same 403; an unpaid booking gets 409.
  - The limit is 30 requests a minute per IP. The route never writes to `bookings`.
- **And only after typing the booking number, then the email it was booked with** (owner, Nov 29 2026: "For safety and security, we can't have this. We need the person to also enter the booking number and then enter the email so it can be more secure", and "make sure sentinel remembers this decision", saved as Sentinel insight 5204c4df). The emailed link travels: it is forwarded and copied to office inboxes.
  - `TravelPartyGate` (inside `TravelPartyCard`, on /travel-party and both confirmation pages) asks first. Nothing about the booking shows before both match: no reference, trip, state or list. /travel-party says only what it is for, and its card has no head of its own.
  - `POST /api/travel-party/verify` checks in this order:
    1. our own pages only (`sameSiteRequest`), and at most 10 tries in 15 minutes per IP;
    2. the shape of what was typed, per field;
    3. possession (`canSeeConfirmation`), before anything typed is compared;
    4. at most 6 tries in 15 minutes per booking;
    5. the booking number (`refCode`: any case, spaces, a pasted "Booking: MAPL-...", O/I/L for 0/1) AND the booking email, with one identical refusal for either (`mismatch`);
    6. only then whether the booking is paid.
  - A match sets `mapl_party` for 30 minutes: HttpOnly, Lax, signed under `travel-party:v1:access:` with the party key (`signPartyAccess` / `hasPartyAccess`, lib/travel-party-server). It names one booking.
  - The verify route answers the view (reference, trip lines, cap, list). It writes and sends nothing.
  - `POST`/`DELETE /api/travel-party` now also require our Origin. Without the access cookie they answer 401 `verify` before saying anything about the booking's state; the card then asks again, with a notice, focus in the booking number.
  - The Privacy Policy describes cookies by purpose, not by name; this one is a short security cookie.
  - Measured at 320 to 1440 in Chromium and WebKit, 7 states: 0 axe violations, 7.33:1 minimum contrast, 48px targets, focus ring 8.66:1, Tab order number, email, button, help link.
  - Sentinel target "https://mapltours.com/travel-party (booking number and email check)": 90, 92, 93, 94; both gates clear.
- **The page's look (owner, Nov 29 2026: "This does not look award winning enough, make it 100/100 with sentinel, and make sure it functions perfectly").**
  - **Layout.** /travel-party is two columns from 1024px (the `.tp-page-inner--wide` 1080px frame, `.tp-layout` grid areas). The heading sits over the card. Beside the card, level with its top, is `TravelPartyAside`, "What each person gets", whose lines are `PARTY_GETS` in lib/travel-party (each one a promise the senders keep; change them with the card's promise and the Privacy Policy). It sits under the card on phones. The panel is the site's dark card: `--ink-card` and its gold tints are shared with the referral page's `.ref-hero`. It must not be sticky: in that grid a sticky panel sat 96px below the card before any scroll.
  - **Steps.** `TravelPartySteps` ("Confirm booking", then "Add travelers") opens the card in both states. It is an ol with aria-current; a finished step says "Done:" in words, and its check pops in once after a live match. In a phone's card the labels are 13px, so each stays on one line from 360px.
  - **Booking number.** The field prints "MAPL-" itself and `tidyRefInput` tidies typing and pastes to the 8 characters. `refCode` still decides. The keyboard ring wraps the whole `.tp-code` box through :has(), behind @supports.
  - **The check's look.** A lock on the reason line, an envelope in the email field, the drawn Arrow on the button, and a turning ring while checking. On a match the check fades out (`data-leaving`, skipped under reduced motion) before the party arrives.
  - **Heading.** The card on this page has no visible head. A visually hidden h2 names the step for heading navigation.
  - **Measured.** Chromium and WebKit at 320 to 1440, 7 states, page and card variants: 0 axe violations; contrast 7.33:1 on the card and 7.44:1 in the panel (against both ends of its gradient); 48px targets; Tab order number, email, button, help link; nothing moves under reduced motion.
  - **Sentinel.** 95, then 96 on the same target. Mobile and WCAG 2.2 AA gates clear.
- **The database decides who is on the list.**
  - `booking_party_add` locks the booking row, refuses an unpaid booking and the booker's own address, and caps the list at the party size (1 to 12, `partyCap`). It brings back a removed person and never re-adds one who stopped.
  - RLS is on, and only the service role can read or call it.
- **Each person gets their own copy, best effort, after the booker's.** Five emails can go to a party member:
  - the trip (no prices, no payment, no booker contact);
  - the day-of driver email;
  - a driver update;
  - the cancellation notice;
  - the review request, the day after the trip: the booker's letter without a first name, sent only on the daily run (`sendReviewRequest`) and only once the booker's own request went. An operator's forced resend is for the booker alone. The review job's deadline is 4.5 s (`REVIEW_DEADLINE_MS`), which leaves room for a send in flight plus its party's copies inside Netlify's 10 s.

  Each copy has these properties:
  - It goes only after the booker's own email succeeded, and never throws, delays or changes it.
  - It is its own email to one person, never a CC or BCC. A BCC would save nothing (Resend counts every BCC recipient as an email), could not carry each person's stop link, and reads as bulk mail.
  - The party's copies go in ONE Resend batch request (`sendEmailBatch`, permissive, so one refused address does not hold back the rest). Resend allows 10 requests a second, and a party of up to 12 sent one request each right after the booker's could have had copies refused. The batch's idempotency key is built from the per-person keys (`travel-party/...`), so a repeat for the same people is delivered once.
  - Each copy has a 2.5 s limit, a stop link and `List-Unsubscribe`. A copy on adding someone is one person and one request (`sendPartyConfirmation`, keyed per row).
  - The stop link is an HMAC under `travel-party:v1:stop:`, keyed by CART_REMINDER_SECRET, else MENTIONS_SECRET, else TRIP_TIPS_SECRET.

  On a party member's arrival copy, the sign shows the booker's name.
- **Nothing else reaches them.** No trip tips, cart reminders, tour upsell, HubSpot, Meta or GA4: those read only `bookings.email`. `travel-party-senders.spec.ts` allowlists every file that touches `booking_party`.
- **Every promise names the review request.** The footer on every party email reads "...so we email you about this trip, and once after it to ask for a review. We use your address for nothing else." (`partyFooter`). The page card's promise and the Privacy Policy sentence say the same; change them together. The confirmation emails' "Traveling with others?" card says only what each person gets (owner, Nov 28 2026, shortened to "Add their email addresses and each person gets their own copy of these trip details, plus the driver's name, plate and WhatsApp before pickup."; the tour email stops after "trip details").
- **A missing table degrades quietly.** If 042 were absent, the reads log and return nothing: the confirmation page and every sender carry on, and only an add fails ("That did not save"). Go live in order anyway: apply 042, check `information_schema`, then deploy.
- **The card** (Sentinel 90, mobile and WCAG 2.2 AA gates clear, Nov 24 2026):
  - One field and one button, with the promise under the label.
  - A refusal is announced once: an alert only when focus is already in the field.
  - Busy buttons keep focus (aria-disabled). Focus never falls to the page after a change. A full party keeps the field reachable (readOnly plus aria-disabled).
  - Rows sit on a subgrid; a container query at 37.5rem stacks them.
  - Addresses break only before the domain, and focusables clear the fixed header (`scroll-margin-top`).
  - Preview it with made-up rows at a temporary `app/zz-*` page and an `/api/travel-party` answered by the test script; never commit the page.
- **The Privacy Policy** carries the approved sentence; change the two together.

Tests:
- `travel-party.spec.ts`: rules and emails.
- `travel-party-server.spec.ts`.
- `travel-party-routes.spec.ts`: API, stop and middleware; the link alone, the paying browser alone or the account alone adds nobody (401 `verify`).
- `travel-party-gate.spec.tsx`: the booking number parser, the signed half hour, the verify route (shape, possession first, one refusal for either field, state only after a match, the cookie, the whole way from link to add), and server renders that show nothing about the booking before the check.
- `travel-party-senders.spec.ts`: send order and exclusions, the review path included.
- `email-send-batch.spec.ts`: one request, separate recipients, no CC or BCC, refusals mapped to the right person, timeouts. A real two-email batch to contact@ was read back from Resend on Nov 24 2026 (delivered, CC and BCC empty).
- The migration was checked in PGlite (29 checks), and the card was measured in Chromium at 320 to 1440 and WebKit at 360 and 390 (47 results).

## Driver roles: fleet manager and driver (Nov 25 2026)

Owner, Nov 24 2026: "Implement role-based permissions for drivers, with two roles ... Regular Drivers: Have access to their assigned rides and tours. Fleet Manager: Can assign and reassign drivers to rides and tours, as well as update pickup times and create new drivers. Collin should be a Fleet Manager." And: "Whenever a driver assignment or pickup time is updated, display a confirmation prompt asking the user to confirm the change before it is saved. It should also contain details about when the system will email the customer, if change happens within the time that the customer would have received the email, send the email after a second confirmation popup. If a change happens and the email is chosen not to be sent, email me an alert." Then "There can be no mistakes to the booking flow, money flow, or webhooks" and "Push when you are sure everything is perfect."

Pieces:
- Migration `043_driver_roles.sql`: `drivers.role` ('driver' | 'fleet_manager'), one working driver per sign-in `email`, the `dispatch_changes` log, and `apply_dispatch_change`, the only way the portal writes a change.
- `lib/driver-access.ts` (pure: who opens the portal, as what) and `lib/driver-access-server.ts` (session, rows, admins).
- `lib/driver-portal-data.ts`: what each role loads, filtered on the server.
- `lib/dispatch-change.ts` (pure: what the guest hears), `lib/dispatch-change-words.ts` (every word of the dialogs), `lib/dispatch-change-server.ts` (plan, commit, follow-up, calendar, sweep).
- `app/api/driver/change` (fleet managers and admins), `app/api/driver/drivers` (the roster for fleet managers), `app/api/driver/change/sweep` with `netlify/functions/dispatch-change-sweep-cron.mjs` (every 15 minutes).
- `components/driver/fleet/` (`Sheet`, `ChangeDialog`, `DriversPanel`), loaded only for a fleet manager. Styles: the `.fm` block in `globals.css`.
- `lib/dayof-rules.ts`: the day-of timing rules, pure, re-exported by `lib/dayof.ts`.

Rules, enforced in code:
- **Who sees what.**
  - A working saved driver whose `email` is the confirmed sign-in address gets that row's role.
  - A retired one gets nothing, even if the address is on the allowlist.
  - With no row, `DRIVER_ALLOWED_EMAILS` still opens the portal, as a fleet manager.
  - Admins see the fleet manager's view at `/admin/driver`, and `?as=<driver id>` shows a regular driver's.
  - A regular driver loads only the rides and tours whose booking names them (`bookingIsTheirs`: exact, any case), with no pay and no change log; the server never sends them more.
- **Who may change what.**
  - Only a fleet manager or an admin may call the change route.
  - A fleet manager adds only regular drivers, and never renames, retires or changes the sign-in email or role of a fleet manager (since Nov 25 2026 a fleet manager's WhatsApp number, vehicle, colour and plate can be changed in the portal, see "Editing a saved driver"). Only `/admin/drivers` makes a fleet manager: its role selector (and its email field, which is also the sign-in address).
  - Retiring a driver is confirmed first.
- **Every change is confirmed before it is saved.**
  - `plan` writes nothing. `commit` saves only if the plan it works out at that moment has the same key (`planKey`: the change and what each ride's guest is told). Otherwise it answers 409 with the new plan.
  - `apply_dispatch_change` locks the booking, refuses one that is not paid, refuses when the booking no longer holds what the person was shown, and keeps a round trip's arrival before its ride back. It writes the driver columns, a ride's time (and the item's `date` when it mirrors that ride's day), or a tour's `pickup_time`, plus the log row.
  - It never touches money columns, status, Stripe or the webhook.
- **When the guest hears** (`legPlan`). The day-of email is written at send time from the booking as it is then, so for each ride the change touches:
  - `automatic`: the day-of email has not gone and the hourly job will send it before the ride (a hotel pickup with at least `DEPARTURE_NOTICE_MIN`, 60 minutes, to spare). Nothing else is sent.
  - `decide`: the day-of email already went with the old details, or cannot go in time. The second step asks: "Save and email {guest}" sends the driver-update email (for a new time, its new-time variant), or "Save without emailing" emails the office (`OPERATIONS_EMAIL`).
  - `unreachable`: no email address. The office is told.
  - `no_driver`: nothing goes until a driver is assigned.
  - Tours: no email tells a tour guest their driver or pickup time, so a tour change has no email and no second step. The dialog says to tell the guest directly.
- **The email can always be written before it is promised.** A send is checked (`guestSendProblem`, and a saved driver on the booking) before anything is saved. A new-time email is refused for a driver who is not saved.
- **Nothing is left unsaid.** An outcome is recorded as settled only once the office has been told whatever it must be told; until then it stays `pending` with its reason. Every 15 minutes the sweep tells the office about any change older than 10 minutes that is still pending: nobody answered, the alert failed, or the function ran out of time.
- **The day-of email going out as a change is saved is caught.** The commit reads the stamps back. A day-of email claimed before the save may carry the old details, so the person is asked again (follow-up mode).
- **`sendDayOf` re-reads the booking after winning its claim** and writes the email from it. A ride moved to another day, left with no driver, or already past has its claim released for the run that should send it.
- **Payouts match drivers by name.** A new or renamed driver, or a ride given to a driver the payout job cannot pay while payouts run, is told to the office, and the dialog says the ride's payment waits. "Cannot pay" is `payeeKnown`, which reads the job's own rule (`driverRecipient`): with `WISE_PAYOUT_DEFAULT_PAYEE` set (Collin, since Dec 6 2026) every driver can be paid, so neither the note nor the alert appears. Assigning a tour's driver changes nothing about who is paid (tours pay `WISE_TOUR_PAYEE`).
- **The ops calendar moves with a new time** (`updateBookingInCalendar`: PUT by derived id, insert if missing). It is best effort and can be retried from the dialog.
- **The regular driver's and the old views are pixel-identical to the pre-change portal.** With no role, `DriverDashboard` is the portal as it was: 40 screenshots in Chromium and WebKit, 320 to 1440, closed, open, focused, hovered and pressed, byte-identical. The driver portal's frozen design rule still holds for everything outside `components/driver/fleet` and the fleet controls.

Tests:
- `dispatch-change.spec.ts`: every pickup hour against `isDue`, each outcome, the plan key, the checks.
- `dispatch-change-words.spec.ts`: every sentence, the new-time emails, house rules.
- `driver-change-route.spec.ts`: an in-memory database with the migration's rules; every path, the race, the sweep, the roster.
- `driver-access.spec.ts`, `driver-portal-data.spec.ts`, `driver-dashboard-roles.spec.tsx`, and the fresh-read cases in `dayof-send.spec.ts`.
- 27 deliberate breakages were each caught on Nov 25 2026.
- The migration was checked in PGlite (65 checks).
- Sentinel 90 after review, with both gates clear at 320/360/390/768.

## Editing a saved driver (Nov 25 2026)

Owner, Nov 25 2026: "have the fleet manager be able to enter the vehicle information for drivers as well. So make him able to edit driver details. Make sure it is perfect. There can be no mistake." Then: "When I look at the driver portal in the admin page, I need to see the same settings that a Fleet Manager would have."

Pieces:
- Migration `044_driver_edits.sql`: `apply_driver_edit`, which saves the driver and the rides that carry them in one transaction (service role only).
- `lib/driver-edit.ts` (pure: who may change what, what changed, which bookings carry the old details, what is still ahead), `lib/driver-edit-words.ts` (every word of the review), `lib/driver-edit-server.ts` (plan, commit, the retire check).
- `components/driver/fleet/EditReview.tsx` (the review's hook and steps), used by the Drivers tab (`DriversPanel`) and the admin Drivers page (`DriverRoster`). Styles: the `.fm` block (`.fm-edits`, `.fm-ride-sub`, `.fm-input[readonly]`).
- `lib/default-driver.ts`: the driver stamped on a new paid ride.

Rules, enforced in code:
- **A booking keeps its own copy of its driver's details, and every email reads that copy.** So a change to the name, WhatsApp number, vehicle, colour or plate moves every paid ride still ahead that carries exactly the old details: an arrival until two hours after landing, a pickup until its time, a tour from its day. Past rides keep what their guests were told. A ride naming the driver with other details (typed by hand) is left alone, and the review counts it. The sign-in email and the role move no ride.
- **Who may change what.**
  - A fleet manager may change every detail of a regular driver.
  - A fleet manager may change a fleet manager's WhatsApp, vehicle, colour and plate, their own included. Never the name (payouts match by name) nor the sign-in email (they would lock themselves out), and never a role.
  - An admin may change everything, at `/admin/drivers`.
  - The portal's route treats an admin as a fleet manager, so `/admin/driver` shows and does exactly what the fleet manager's portal does: their name on it, their own row marked "You", the same Edit buttons and the same locks.
- **Reviewed before saved**, as a ride change is. `plan` writes nothing. `commit` saves only under the same plan key. A request without a mode (a page older than the review) is refused with "reload".
- **`apply_driver_edit` re-checks inside one transaction**: the driver as shown (`changed`), the other drivers' names and emails (`duplicate`), and each booking (paid, still carrying the old details). A ride that changed meanwhile keeps its details and is reported.
- **When the guest hears**, ride by ride, by `legPlan`:
  - automatic: the day-of email will carry the new details;
  - the second question, when the day-of email already went or cannot go in time. "Save and email" sends the driver-update email's new-details variant (`about: details`: "Your driver today: updated details", each change said once), keyed `dispatch-change/<change id>/<leg>`. "Save without emailing" tells the office;
  - tours: no email, since tour guests are not told their driver.
  - An outcome not yet settled stays `pending` for the sweep.
- **The log names the driver's id on both sides** (`driver_id` in `before` and `after`). So an edit, a rename included, reads "X's details changed" on the cards, and any follow-up email is the new-details one (`isDetailsEdit`).
- **A driver with rides still ahead is not retired** (both routes). The refusal names each ride, soonest first.
- **New paid rides get the default driver as saved** (`defaultDriverColumns`). The webhook and both checkouts read the working driver named `DEFAULT_DRIVER.driver_name` and stamp those details. On any doubt (no row, two rows, an error, no answer in 1.5 s) they stamp the constant, as before. The constant alone would have gone stale after an edit.

Tests:
- `driver-edit.spec.ts`: the rules, every sentence of the review, the new-details email.
- `driver-edit-route.spec.ts`: both routes over an in-memory database with 044's rules: every outcome, the races, the sweep, the locks, the retire check.
- `default-driver.spec.ts`, the default-driver block in `stripe-webhook.spec.ts`, and `driver-dashboard-roles.spec.tsx` (the Drivers tab, the locked form, the preview banner).
- The migration was checked in PGlite (29 checks).
- Walked in Chromium and WebKit at 320 to 1440 with made-up rows. Sentinel 87, with both gates clear (measured).

## Referral program (Nov 26 2026; LIVE, payouts on)

Owner, Nov 26 2026: "The admin can add an email account that initiates and invitation. when the user signs in with their gmail, they go to their referral page, on the ferral page they can create there coupon code and create different coupons, max 7, the coupons should give 5% off and give the referrer a certain amount ... The refer login should have it's own slug ... a way to see payouts and usage for every coupon ... a way to manage the referrer and see payouts on the admin page. Payout will be done through Wise so we will need the referrers to have a USD wise account ... there can be no mistakes", then "make sure everything is secure as well". In the question dialog: "3% of what guest pays", "mapltours.com/referrals", and "Draft both, I approve" (the referral terms and the Privacy Policy wording).

**Status:**
- **Approved** by the owner in the question dialog on Nov 26 2026: the terms (`lib/referrals/terms.ts`) "Approve as written", the Privacy Policy wording "Approve as written" (three lines, pinned in `privacy-processors.spec.tsx`; the policy is dated November 26, 2026), and "Yes, apply and deploy".
- **Terms version 2026-11-27** (owner, Nov 27 2026, in the question dialog, before any partner had accepted): "Sharing your codes" now asks a creator who shares a code in a post, story or video to say clearly that they earn a commission (#ad, or "I earn a commission when you book with my code"). US, Canadian and UK advertising rules require it, and the business can be held responsible. Pinned in `referral-terms-emails.spec.tsx`. A later change to the words needs a new `TERMS_VERSION`, so each partner's acceptance names the words they saw.
- **Monthly payouts, terms version 2026-11-28** (owner, Nov 28 2026: "make the payout for the referrals monthly", and in the question dialog "1st of each month"). Payouts go on the 1st of each month at 09:45 Jamaica, any weekday (Wise pays one Wise account from another on a weekend too): `PAYOUT_DAY_OF_MONTH` in `lib/referrals/rules.ts`, which `payoutDayFor`, `dueOnRun`, the ledger and the run all read. They were every Monday until then. The terms' "When you are paid" reads "once a month, on the 1st"; the version moved with the words, so the one partner who had accepted 2026-11-27 (no bookings or payouts then) agrees again on their next visit. The page, the sign-in, the invitation, the account email and the desk say the 1st; `referral-terms-emails.spec.tsx` keeps "Monday" out of the terms and both emails. The US$1,500 limit is per payout, so a referrer's month above it now waits for a person.
- **Migration 045** was applied to production on Nov 26 2026 and checked in information_schema: 5 tables, 3 coupon columns, 8 functions, the trigger enabled, RLS on, no grants to anon or authenticated, functions executable by the service role only.
- **Deployed** the same day (abd4182).
- **Payouts switched on** the same evening, on the owner's word ("turn them on"): `REFERRAL_PAYOUTS_ENABLED=1` on Netlify, production context only, like `WISE_PAYOUTS_ENABLED`, so a deploy preview never pays. The dry run just before planned nothing (no partners yet).

Pieces:
- Migration `045_referrals.sql`: tables `referrers`, `referral_earnings`, `referral_payouts`, `referral_payout_items`, `referral_events`; `coupons.referrer_id`, `referral_hold`, `retired_at`; trigger `coupon_redemptions_referral_earning`; functions `accept_referral_terms`, `create_referral_code`, `set_referral_code_status`, `set_referrer_status`, `save_referrer_payout_account`, `set_referral_earning_void`, `claim_referral_payout`. RLS on, service role only.
- `lib/referrals/`: `rules.ts` (pure: codes, commission, pay days, statuses), `access.ts`, `payout-account.ts` and `wise-address.json` (Wise's address rules for 229 countries), `ledger.ts` (both pages' views), `server.ts`, `payout-server.ts` (saving the Wise account), `payout-run.ts` and `payout-store.ts` (the Monday run), `resolve.ts` (a payout that needs a look), `emails.ts`, `terms.ts`, `wise-env.ts`.
- Routes: `app/api/referrals` (the referrer's page), `app/api/referrals/payout-account`, `app/api/referrals/payouts` (the run, `CRON_SECRET`), `app/api/admin/referrals`; `netlify/functions/referral-payouts-cron.mjs` (daily 14:45 UTC, 09:45 in Jamaica). The Wise webhook falls back to referral payouts when a transfer is not a driver payout.
- Pages: `/referrals` (`components/referrals/ReferralApp.tsx`, `PayoutAccountForm.tsx`, `TermsDialog.tsx`, inside `ReferralShell.tsx`), `/referrals/login`, `/admin/referrals` (`components/admin/ReferralDesk.tsx`). Styles: the `.ref-*` block in `globals.css`, kept before the cookie block (`consent-wiring.spec.ts` reads from there to the end of the file). Emails: `emails/ReferralInvite.tsx`, `ReferralPayoutAccount.tsx`, `ReferralPaid.tsx`.

Rules, enforced in code:
- **A code is a coupon.** Each referral code is a `coupons` row with `referrer_id` (5% off), so both checkouts price it and the Stripe webhook redeems it as it does JAMAICA5: neither checkout route nor the webhook changed. The Coupons desk leaves referral codes out.
- **The database writes the earning** when it writes the redemption (AFTER INSERT on `coupon_redemptions`), with the rate frozen at that moment, and never fails the redemption. A paid booking whose earning is missing is recorded by the next run ("recorded late").
- **What a referrer earns:** their rate (3% unless the admin changes it, at most 10%) of what the guest paid, never more than MAPL keeps on that booking after the card fee (3.7% plus US$0.30), in `commissionFor`. A figure that cannot be read earns nothing. Negril round trip for two at 3%: the guest pays US$184.30, the referrer earns US$5.53, MAPL keeps US$9.65 (US$24.52 without a code). MAPL keeps more than nothing on all 2,786 ride fares.
- **When it is paid:**
  - Payable from the later of the Jamaica day after the trip's last day and 48 hours after booking (the free-cancellation window).
  - Paid by the run on the 1st of the month (09:45 Jamaica) on or after that day. The cron runs daily, so a missed run is caught up the next day.
  - Under US$1 waits for the next month's payout.
  - Held, with the reason, when the referrer:
    - is paused, removed or not set up;
    - has no Wise account, or changed it in the last 72 hours;
    - has a payout that needs a look or came back.
  - Also held: a booking whose guest asked for a refund.
  - Limits of US$1,500 a referrer and US$3,000 a run (`REFERRAL_MAX_PAYEE_USD`, `REFERRAL_MAX_RUN_USD`) hold the rest for a person.
- **Only the referrer's own Wise US-dollar account.** Setup checks the routing checksum and Wise's address rules, then creates a Wise recipient from the details typed (`POST /v1/accounts`). It keeps the recipient only if a quote to it goes balance to balance for nothing (payOut `BALANCE`, fee 0). Any other account is refused and switched off at Wise. The payout run checks the same before every transfer. Wise names the account type "Aba" in the 2026Q4 API and "aba" in v1, so it is compared without case: a strict match would have refused every real account (found against the owner's two recipients on Nov 26 2026, quotes only).
- **Bank details are never kept or logged.** Only the recipient id, holder name, last four digits and legal type are stored. A Wise refusal is mapped to the form's fields by path name only, and the page never echoes an account number. Saving needs a sign-in within the last 60 minutes and the last four digits the page showed, so a stale tab cannot overwrite a newer account. Limits: 10 tries an hour per IP, 5 per referrer.
- **Who gets in:**
  - A confirmed sign-in address (Google or email) matching one live `referrers` row. Anyone else sees a refusal naming the address they used.
  - `/referrals` is in `AUTH_ROUTES` and noindex.
  - Neither `/referrals` nor `/admin/referrals` loads trackers or the cookie question. A page that already loaded them reloads without them.
  - Every change must come from the site's own page, as JSON (`sameSiteRequest`).
- **Codes:**
  - 4 to 16 letters and digits.
  - Never starting MAPL (issued coupons and gift cards use it), no misleading words (FREE, REFUND, ...), and no number from 6 to 100 at the end (it reads as the discount).
  - Unique across all coupons.
  - At most 7 not retired (paused ones count). Retiring is for good.
- **What a referrer sees of a guest:** the tour or ride, its dates, the code and what the guest paid. Never a name, email, phone, hotel, flight or booking reference.
- **The admin desk** can:
  - invite (Preview, a test to one address marked [Test], a real one with ops on BCC), and send an invitation again;
  - pause, resume or remove a referrer, and change a rate (for bookings paid from then on);
  - hold, release or retire a code;
  - not count a booking (the referrer reads the reason), or count it again;
  - resolve a payout.
- **Resolving a payout that needs a look:** the admin says what Wise shows, and Wise is asked before anything is saved (`lib/referrals/resolve.ts`):
  - "It was paid" keeps its commissions paid and sends the payout email once.
  - "It was not paid" first cancels a transfer still waiting for our money, then frees the commissions for the next run.
  - An answer Wise contradicts is refused.
  - A payout whose money came back is resolved once the referrer's account is fixed.
- **The run** pays one transfer per referrer with the driver payouts' own steps from `lib/payouts/run.ts`: claim, quote, requirements, a transfer with `customerTransactionId`, then fund once with read-back. Wise's `payment.exists` counts as funded. An unknown outcome is `needs_review` and holds that referrer. Off unless `REFERRAL_PAYOUTS_ENABLED` is exactly `1`; otherwise the cron does not call the route. `?dry=1` always only plans.
- **The office is emailed only when something needs a person:**
  - a payout that failed or needs a look;
  - an earlier payout that changed;
  - a commission recorded late;
  - a payout email that did not go;
  - a hold only a person can lift: the US$1,500 or US$3,000 limit (`needsPerson`).
  
  Routine holds never email: under US$1, a new account's 72 hours, no account yet, a paused partner, or an earlier problem already told. The run plans every day, so they would arrive daily. Each payout email to a partner copies the office.
- **Times on the admin desk are built from Intl parts.** Safari joins a date and a time with "at", so `toLocaleString` made Safari's text differ from the server's HTML, a hydration error on every load.
- **The partner page and the desk, redesigned (Nov 28 2026; owner: "the referrals sections need to be more award winning and intuitive").** The small rules live in `lib/referrals/share.ts` (tested in `referral-share.spec.ts`).
  - **Set-up holds its own step.** Until a partner has a code that is not retired and a Wise account, one card at the top shows four segments ("Step 3 of 4: Create a code") and holds that step's form itself: the first code with one-tap ideas, then the Wise form.
  - When the last step is saved there, the card stays: all four segments full, the server's answer, a filled Share and Close.
  - **The next payout is the one large figure,** on the page's one dark card (see "Full page" below).
  - **Each live code is a ticket.** Share is the filled action: the phone's share sheet, or the words copied where there is none. Copy code sits beside it.
  - The shared words are `shareMessage`. They end "I earn a commission when you book with my code.", the disclosure the terms ask for in a post (Nov 27 2026).
  - A paused or held code offers no sharing.
  - **Bookings are grouped by where the money is:** Coming to you, Paid to you, and a closed Not earned. The group totals are the page's own figures (`earningGroup` mirrors the ledger's WAITING).
  - A payday still ahead reads "In the payout on Friday, January 1, 2027, once the trip has happened." on both pages.
  - **The desk's partner list is read closed (Dec 3 2026; owner: "This section needs to look better, it is very long", then "make it perfect, there can be no mistakes").** Each partner is one row: a heading holding one native button, the Bookings list's own accordion (`.adm-ref-head`, the same chevron, grid-rows panel, inset focus ring). One partner is open at a time. Measured at 390px: 948px for five partners, where it had been 4,063px. Sentinel 63, then 87, on "MAPL Tours Jamaica admin: Referrals partner list (rendered)".
    - **The row says it all without opening:**
      - the name, the state badge, and "Needs a look" or "N need a look" in red;
      - the business, the rate and the counted bookings;
      - a four-bar set-up meter beside the words: "Set up · 2 live codes · Wise ending 4567", "Set-up 3 of 4 · no Wise account yet", or "invitation sent Dec 3, not signed in yet";
      - what they are owed with its payday or its hold ("Next payout Jan 1", "Held while paused", "Nothing due Jan 1"), else "No bookings yet".
    - Screen readers hear the name and badges, then one sentence built from the same parts. The meter is hidden from them, because the words carry it.
    - **The record is built the first time its row opens** and kept after, so the list carries only its rows. It shows only what is there:
      - the email, and once set up, when they agreed and whose account it is;
      - the steps, only while one is missing;
      - the money strip, only once there are bookings or payouts, with no second "Owed" (the row has it), and a moment's mark on any figure an action changed;
      - Codes, Bookings and Payouts only when they hold something, with the empty ones named on one quiet row ("No codes, bookings or payouts yet"), then Rate, note and history; a code nobody has used says "No bookings with this code yet." rather than a row of US$0;
      - the state's actions last, with Remove or Cancel the invitation at the far end.
    - **Focus never falls to the page.**
      - Every question (Pause, Remove, Retire a code, Do not count, the Wise check) takes focus as it opens. It gives focus back to the button that asked, on Keep or Cancel and on a refused save.
      - After a retire or a resolve, the item keeps focus.
      - A pause or resume re-sorts the list, and focus follows the row.
    - **"Needs a look" lines** open that partner and the named section, put focus on its summary, and scroll it fully into view once the record has eased open.
    - "Live" counts only codes guests can use: "2 live, 1 paused, 1 retired".
    - With payouts on, the payouts sentence is a quiet line, and Needs a look is the only warm block.
    - **Measured on Dec 3 2026:**
      - 44px targets at least 8px apart at 320 to 1440 (section rows are 44px with 4px above and below);
      - smallest text contrast 5.38:1, focus ring 8.66:1;
      - axe clean in Chromium and WebKit;
      - hover shading only under `(hover: hover)`.
    - **Tests:** `tests/unit/referral-desk.spec.tsx` pins every row's words, the record built on first open, the empty states and the actions; 6 deliberate breakages were each caught. The styles are the `.adm-ref-*` block in `globals.css`.
- **Full page like the driver portal (Nov 28 2026; owner: "It should be full page like the driver portal", "The terms for the refferals need to be popups not accordians", "use sentinel to make it 100/100").**
  - The driver portal's ink band with its gold hairline (`ReferralShell`, also on `/referrals/login`), then its paper ground (#F4F1EB), the full width of the window on 16 to 32px gutters.
  - **One dark card answers "what next".** With anything booked: the next payout, its day, where it goes or what holds it, one filled gold Share (the code with the most bookings), and the words Share sends, quoted. Set up with nothing booked: the code itself with Share and Copy code. While a set-up step is up the card offers no Share: one next step at a time.
  - Two tiles beside it: Coming to you ("All of it in the next payout" when it is) and Paid to you; their figures size to the tile (container query).
  - **Codes, Bookings and Payouts are WAI-ARIA tabs** carrying their counts: arrows, Home and End move between them; the choice stays in the address (`#codes`); Bookings opens first when there are bookings, Codes straight after the terms. Every panel stays mounted, so a half-typed code survives a switch. On a phone the tabs are a full-width control with the count under the name.
  - Every code, booking and payout is a card in an auto-fill grid with the portal's 4px left edge: gold still coming, green paid, grey not earned ("Not earned" over the struck figure). A booking's facts sit on two short lines. Make another code is a dashed card in the grid.
  - **The terms open in a popup** (`TermsDialog`, a native modal dialog): a bottom sheet on a phone, the page still behind it (`lockScroll`), focus on its title and back to the button that opened it. On the first step its "I agree" ticks the agree box and focuses it; from How it works it has Close only. The words are `referralTerms`, unchanged.
  - The first step is two columns from 1024px: who they are, what one booking earns and how it works on the left, the form on the right (in view while the rest is read).
  - "Where we pay you" shows unless the set-up card holds it; at step 3 only for a partner who already has an account, or whose form was open when set-up moved back.
- **The partner page sells it (Nov 29 2026; owner: "Add the referrals program to the partnership page").** `/partner` (`components/PartnerView.tsx`) has a `#referrals` section before the enquiry form, and a fifth "Who we work with" row (hotels, villa hosts and creators) pointing to it.
  - **Its figures are never typed.** `app/partner/page.tsx` reads the rate, the discount, the code limit, the payout day and the cancellation window from `lib/referrals/rules` and `lib/refund-pricing` on the server and passes them down (the rules module imports the rate card, so it stays out of the browser). The search description uses the same values. `tests/unit/partner-referrals.spec.tsx` holds each sentence to the rules and the payout day to the approved terms' own wording, and fails if a figure appears typed in the view.
  - **One ask, beside the deal.** The ink card (the portal's `.ref-hero` look) holds the terms, the conditions (counts after the trip and the 48-hour window; cancelled or refunded earns nothing; partners never see guests' names or contacts), then the gold "Ask for my invitation" and "Free to join...". It is a real link to `#apply`. With JavaScript it chooses "Referrals: hotel, host or creator" in the enquiry form, which then reads "Ask for your invitation.", marks the picked answer (a gold edge and a note, the note's fade only without reduced motion) and submits as "Request my invitation". The enquiry still goes to `/api/contact` with that answer in the subject; joining stays by invitation from `/admin/referrals`.
  - The operators' listing terms are still agreed one to one, and the page now says so only of listed experiences.
  - Measured in Chromium 320 to 1440 and WebKit 390 and 1440 with mobile emulation: 0 axe violations, smallest contrast 6.91:1, 44px targets 8px apart, the layout viewport equal to the device. Sentinel 84, 88, then 89 on "https://mapltours.com/partner (referral program section)"; both gates clear. The enquiry form's name, email and business fields gained autocomplete hints (WCAG 1.3.5).
- **Wise does not open accounts for people who live in Jamaica** (found Nov 29 2026): Jamaica is not on Wise's list of countries where people can hold money (wise.com/help/articles/2813542). The program pays only into the partner's own Wise US-dollar account, so a partner living in Jamaica cannot reach the payout step today. A partner living elsewhere (a host or owner abroad) can. The owner chose "Wise only, said up front" (question dialog, Nov 29 2026), so the partner page's payout row and the invitation email (`emails/ReferralInvite.tsx`) both said "Wise does not offer one to people who live in Jamaica." On Dec 3 2026 the owner had that sentence taken off both ("remove this"): payouts stay Wise only, and `partner-referrals.spec.tsx` and `referral-terms-emails.spec.tsx` now pin that it is gone. The terms are unchanged.
- **Weekly news and a monthly statement (Dec 3 2026; owner, in the question dialog: "Weekly only when there is news and monthly").** The rules are `lib/referrals/digest.ts` (pure), the run `lib/referrals/digest-run.ts`, the emails `emails/ReferralNews.tsx` and `emails/ReferralStatement.tsx` (sent by `sendNews` and `sendStatement` in `lib/referrals/emails.ts`), the route `app/api/referrals/digests`, and the job `netlify/functions/referral-digests-cron.mjs` (daily 16:00 UTC, 11:00 in Jamaica, after both payouts).
  - **The news** goes on a Monday (Jamaica), only to an active partner with something new: a booking made with one of their codes, a commission now earned, one on hold (refund asked for), one that counts again, or one not counted. New means the booking's status differs from the status the last news email recorded (referral_events kind `news_sent`, which keeps every booking's status), never a time window, so a missed week is told the next time and nothing twice. A partner's first email tells the bookings of the last 7 days. Money paid or on its way is the payout email's to tell.
  - **The statement** goes on the 1st (caught up to the 7th), once per partner and month (kind `statement_sent`), only when there is something to report: the month's bookings with their status and commission, what was paid in the month and today, and what is still coming, with "Add my Wise account" when the commission waits on one. A partner who gets a statement gets no news that day; it waits for the next Monday.
  - **Every figure comes from `lib/referrals/ledger`**, the page's own composition, so the email and the page never disagree. Never a guest's name, contact, hotel, flight or booking reference. The office is on BCC, as on every partner email; the Resend key is per partner and day or month.
  - **Off until `REFERRAL_DIGESTS_ENABLED` is exactly `1`** (production context, like the payouts): the cron does not call the route, and the route only plans. `?dry=1` answers the plan (partner ids shortened, subjects, no address); `?dry=1&kind=weekly|monthly` plans a kind on any day.
  - Tests: `referral-digest.spec.tsx` (every news transition, Mondays and the statement window in Jamaica time, the emails, and the run, route and cron over an in-memory database). 13 deliberate breakages: 12 caught; the one missed removed a defensive line the later rules already covered.

Not decided or not built (the owner's):
- a share link or QR card per code (it would pre-fill the code at checkout);
- spotting a referrer's own bookings (the admin not-counts them by hand);
- getting back a commission already paid on a booking refunded later (the desk marks it "Paid, then refunded").

Tests:
- Specs: `referral-rules`, `referral-access`, `referral-payout-account`, `referral-payout-account-server`, `referral-ledger`, `referral-payout-run`, `referral-resolve`, `referral-webhook`, `referral-terms-emails`, `consent-wiring`, `payouts-route`.
- `referral-routes` runs the page routes and the admin desk over an in-memory database, the resolve flow against a fake Wise.
- 36 deliberate breakages were each caught (Nov 26 2026).
- Migration 045 was checked in PGlite 0.2.17 (95 checks; 0.3.x fails on plpgsql exception blocks).
- Measured in Chromium and WebKit from 320 to 1440: mobile and keyboard gates clear, axe 0 violations in 36 runs.
- Sentinel: 88 for the referrer page, 87 for the admin desk (Nov 26); the full-page referrer page 90 (Nov 28).
- The full page (Nov 28 2026): 110 measured runs (11 states, 320 to 1440, Chromium and WebKit: 0 axe violations, 44px targets 8px apart, no overflow); the interaction checks (tabs by keyboard, the popup's Escape, shade, Tab and I agree, share fallbacks, focus after pause, retire and a new code) pass in both engines at 390 and 1440; nine deliberate breakages of the monthly rule and its words were each caught.

## /admin: the admin sign-in (Nov 28 2026)

Owner, Nov 28 2026: "Can we make the admin page just /admin not /admin/login". `app/admin/page.tsx` signs an admin in (`components/admin/AdminSignIn.tsx`: Google first, email through the site's sign-in; styles `.adm-signin`) and sends them on to `next` or the bookings.

- Every admin page sends a visitor who is signed out, or signed in with an account that is not an admin, to `/admin?next=<that page>` (`adminEntryHref`, `lib/admin-entry.ts`); `/admin/videos`, a client page, links there instead. The driver preview keeps its own "Not authorised" for a non-admin (it points drivers to their portal).
- `next` is only ever an admin page's own path (letters, digits and hyphens in segments, `adminNext`); anything else is the bookings. `/admin` is in `getSafeRedirect`'s exact list.
- A signed-in account that is not an admin is told so by address, with "Use another account"; a check that cannot be made says so, never "not an admin". Tested in `admin-entry.spec.ts`.

## Ride times as booked, and the assigned driver on every card (Nov 28 2026)

Owner, Nov 28 2026: "For the edit hotel pickup time, make sure the user input is saved in the database, as well with the edited time" ("We should save what the guest entered, what our system calculated and what Collins entered"), and "make sure the admin and Fleet Manager can clearly see the driver who is assigned without them having to click the change button".

- **Migration 046** (`046_ride_times_as_booked.sql`): `booking_items.departure_flight_at` (the flight home as the guest typed it), `departure_pickup_calculated_at` (210 minutes before it), `departure_pickup_booked_at` (the pickup as booked) and `arrival_booked_at`. `departure_at` and `arrival_at` stay the time now. `replace_booking_items` is 025 plus the four columns (a bad flight value is stored as null, never a failed checkout); `apply_dispatch_change` is 043 plus filling a leg's booked column on its first edit, never after. A backfill fills old rows from the earliest logged change, else the current time. Production's two functions were checked equal to 025 and 043 before it was written over them. **Applied to production on Nov 28 2026** (owner: "Apply it now") as one transaction and checked: the four columns (timestamptz, nullable), the three functions service role only, both function bodies equal to the file, and the backfill (23 of 23 return pickups and 30 of 30 landings booked; Collin's two Nov 27 edits keep the guest's time as booked).
- **The money path does not see it.** The checkout page adds the flight time to the POST after the order key is taken: never priced, hashed, sent to Stripe or used to reuse or supersede an intent. The route keeps it only when it fits the pickup in the same request (`lib/ride-times`), else drops it, and never refuses over it. Agents (WebMCP, `/mcp` links as `takeoff`, `/book`, agent pay, cart-reminder links) pass a stated time through.
- The fleet view and the dispatch page read the record ("Flight departs 2:30 PM (from the guest)", "Pickup we set: 11:00 AM", "Pickup now 10:30 AM, changed by Collin, Nov 27"). The regular driver's view is unchanged.
- Closed cards name the driver, or "No driver yet": the fleet manager's ride and tour cards, the admin bookings cards for paid rides and tours, and the admin next-up card.
- Tests: `ride-times`, `assigned-driver-shown`, `booking-items-fallback`, `change-log`, and cases in `transfers-checkout-paths`, `one-page-supersede`, `transfer-cart-hash`, `agent-booking-link`, `agent-pay`, `webmcp-tools`, `cart-reminders`, `driver-portal-data`. Migration 046 was checked in PGlite 0.2.17 (69 checks).

## Rules from the Nov 13 2026 audit

- **One `<main>` per page, and it is `LayoutShell`'s** (`<main id="main-content">`, where the skip link lands). A page's own wrapper is a `<div>`; seven screens used to nest a second one (`tests/unit/one-main-landmark.spec.ts`).
- **Lock page scroll only through `lib/scroll-lock`** (`lockScroll()`), never by writing `body.style.overflow`. Two separate locks released in React's parent-first order left `/checkout` unscrollable after leaving the reel with a sheet open.
- **A persisted store may not exist.** Where the browser refuses localStorage zustand attaches no `persist`; `LayoutShell` and `useHydrated` allow for it, and the cart's `merge`/`migrate` accept any stored shape. Do not call `.persist.*` without checking.
- **A checkout answer is about the order that was SENT.** Both one-page checkouts apply a server answer to the page only when `pricingKeyOf(payload)` still equals the order on the page.
- **`/api/gifts/validate` releases stale claims before judging a card** (`releaseStaleGiftClaims`), or a card smaller than the cart stays at $0 after an unfinished payment. Its one refusal message is the same for every unusable code.
- **Paid-booking emails are bounded and repeat-safe:** both senders (the webhook's copies and `lib/email/booking.ts`) pass `CONFIRMATION_SEND` (`lib/email/confirmation-send.ts`, a 3.5 s limit) and a `dedupe` name; `sendEmail` turns that into a Resend idempotency key with a fingerprint of the message. Keep the two copies of the senders identical.
- **The tour confirmation prints a per-person price only for a tour priced per person** (`perPersonPrice` in `emails/BookingConfirmed.tsx`).
- **The abandoned-cart job skips a cart whose guest has since paid for the same kind of booking**, and its claim requires the row to still be `pending`.
- **Review requests go out the day after the last service DAY in Jamaica** (`lastServiceDay`), which the daily 9:00 job sends the next morning.
- **Server redirects name the public site** (`lib/site-origin.ts`): `/auth/callback` used to send a signed-in guest to Netlify's per-deploy host. Password resets return through the callback to `/login/reset`.
- **A hotel's reopening label is read through `reopensAhead`**, so a date that has passed stops being said everywhere.
- **First-visit language never shows a currency the visitor's country does not use** (`COUNTRY_LANGUAGE` in `lib/i18n.ts`); Spanish for the Americas is `es-419`, in US dollars.

## The cookie question: UK, EU and EEA visitors (Nov 14 2026)

Owner, Nov 14 2026: "Build a consent prompt" (UK and EU visitors see a small prompt, and trackers load only after a yes). `lib/consent.ts` holds the rule, `components/ConsentPrompt.tsx` asks, `components/Trackers.tsx` waits for the answer. The bio page has the same module (`lib/consent.mts` there), and one answer serves both sites.

Rules, enforced in code:
- **One rule, `decide`.** Do Not Track or Global Privacy Control wins over everything, a yes included; then an answer on record; then where the visitor is: asked in the region, left alone outside it. The region is the EU's 27, its seven territories with a code of their own, Iceland, Liechtenstein, Norway, the UK with Jersey, Guernsey, the Isle of Man and Gibraltar, and Switzerland (outside the EEA, but Google's EU user consent policy has covered visitors there since July 2024, and two of the tags are Google's).
- **Where the visitor is.** The country comes from `/api/geo` (Netlify's header, never cached), cut off at three seconds. "UK" and "EU" count as the region; a placeholder (`XX`) counts as not known. When the country is not known the browser's time zone decides: `Europe/` and the zones in `REGION_ZONES_OUTSIDE_EUROPE`, which mirror the list (Cyprus is filed under Asia, Ceuta under Africa, the French territories under America and Indian); a clock that says nothing about place (UTC) is asked. So a failed lookup can still get two things wrong, both narrow: a visitor in the region whose device keeps another region's time is not asked on that page (a clock-only placement is never remembered, so the next page looks them up again), and a visitor outside it on a European or placeless clock is asked needlessly.
- **One cookie, `mapl_consent=<yes|no|na>.<seconds>`,** on `.mapltours.com`, so the bio page and the site share it. An answer is written for 180 days; "outside the region" for one day, and only when the lookup named a country. Nothing is stored for a visitor in the region until they answer. A browser that will not keep the cookie can still answer: the answer stands for the page. Safari cuts a cookie written by script to 7 days (24 hours when the visit came from an ad click), so a guest on an iPhone is asked again sooner than 180 days; setting it from the server would lift that and is not built.
- **`watchConsent` keeps the decision current** and is the only place that looks the country up: at load, on an answer, when the tab is looked at again (the answer is a cookie, and another tab or the bio page can change it), on return from the back/forward cache, and on every change of page. "Wait" always has a lookup behind it. A visitor read as outside the region stays placed for the page, so that cookie lapsing mid-visit changes nothing.
- **Everything that measures asks `trackingOptedOut()`** (`lib/attribution`), which asks `consentBlocksTracking()`: the tags, the `dnt` flag on a booking (so the webhook skips Meta and GA4), the discount code's Lead, the pixel's purchase match, and every event in `lib/analytics` at the moment its tag is ready. A new tracking path must ask it too. The tags wait until the visitor has been placed; the paths that cannot wait go by the browser's clock for that moment.
- **Our own note of where a visitor came from waits for the same answer.** For a visitor who may not be measured, `lib/attribution` writes nothing to the browser and reads nothing back. The landing is held in memory for the page (`held`), still goes with a booking made on that visit beside `dnt: '1'`, and is stored on a yes or once the visitor is placed outside the region. A no removes what was stored, on the click and on arriving with a no given elsewhere. In the moment before placement a clock outside the region has the landing written at once, as it always was (so nothing changes for the guests who are most of our bookings), with a copy kept (`pending`): if the lookup then says "in the region", it is taken back out and held.
- **A no stops the tags.** A tag cannot be taken off a page, so when the answer stops being yes (here, in another tab, on the bio page, or because it lapsed) Trackers switches off what can be switched off at once (`ga-disable-<id>`, a consent update, the pixel's revoke), before the tags' cookies are cleared, and loads the page again without them: never on a page where a guest pays or signs in (`NO_CONSENT_PROMPT_PATHS`), never while `lib/payment-lock` says a payment is going through. Leaving such a page is when the reload happens instead. Hotjar has no off switch, which is the reason for the reload.
- **Google is told.** The gtag block opens with `gtag('consent', 'default', ...)`, all four keys granted, because that block only exists for a visitor who may be measured. Without it Google sets aside the visit of somebody in the region who said yes. If the question ever stops covering one of the four uses, that key must stop saying granted.
- **The question is an honest one and has to stay so.** Two answers of the same size, weight and colour, "No thanks" first; nothing chosen for the visitor; ignoring it is a no. It names Google, Meta and Hotjar and the three things a yes allows (seeing how people use the site, measuring our ads, showing our ads to people who have visited), and says booking works either way. It is asked in Spanish, French, German and Portuguese where the site speaks them (`lib/i18n.ts`).
- **A card at the top of the page, which scrolls away with it.** Absolute, not fixed: a guest who reads on without answering never has it over the form they are filling in. Never at the bottom, where the buttons that book are. It sits above the page (95) and below everything that opens over the page: the phone menu (99), the navigation (100), the search sheet, the cart, the reel's sheets, every dialog. It is not put at all where a guest pays or signs in; a visitor in the region who has not answered is simply not tracked there.
- **Opened by the guest, it is a different card:** pinned to the screen where they are and above the menus (400), never taller than the screen, with a Close of its own (looking is not answering), Escape, and the focus handed back to the button that opened it. That button passes itself to `requestConsentPrompt`, because Safari gives a tapped button no focus to find it by. The ways in: "Cookie Preferences" in the footer, in the Privacy Policy's Cookies section, and in the language and currency menu, which is in the navigation of every page, the ones with no footer included (transfers, contact, the account). The reel has no navigation; closing it is one tap from a page that does.
- **The discount popup waits for the card, but only for its first 20 seconds** (`CONSENT_HOLD_MS`). The card stays until it is answered, and without a limit a visitor in the region who ignored it would never be offered the discount.
- **The Privacy Policy's Cookies section describes this; change the two together** (`privacy-processors.spec.tsx`).

Tests: `consent.spec.ts` (the rule, the cookie, the browser, the watcher), `consent-wiring.spec.ts` (where it is asked, the tags behind it, the honest card, the layers), `attribution-consent.spec.ts`. `tests/setup/consent.ts` places every other test's visitor outside the region, so the suite passes in any time zone. No test mounts the two components (the repo has no DOM library): what they do on a page is checked in a browser.

To see it, fake the country at `/api/geo` in a Playwright script (`page.route`), never by changing code. The tags load only on the live host, so a check of the tags themselves serves a local build on the site's real address through a route that answers every `mapltours.com` request from the local server and refuses every other host. Nothing then reaches production or a third party. To see what Google's tag sends, let only its script through and refuse every request it makes: a yes shows `gcs=G111` on each.

Still the owner's to decide:
- The Privacy Policy's Meta section says the pixel shows which ads bring people to us, and does not say that we also show our ads to people who have visited (the "Site visitors 180d" audience). The question says it; the policy needs one sentence, and legal pages are edited only on his word.
- A yes also lets the pixel and the Conversions API send hashed contact details with a purchase, as the policy's Meta section describes. The question names the three uses, not that. Whether a visitor in the region should be matched that way at all is his call, and a lawyer's.
- A ride's `dnt` is the one sent with the quiet save. A no given in another tab between that save and Pay is not sent again, because the order has not changed. Closing it touches the checkout's request and is not done.
- Setting the cookie from the server, so that Safari keeps an answer for the full 180 days.

## Dunn's River video (Dec 17 2026)

Tour 1 plays real footage of Dunn's River (`/media/video/dunns-river-falls-climb-v3.mp4` and its phone, card and poster copies), from the YouTube short of "Scott and Tracy Traveling" (youtube.com/shorts/v7hZg8SNnv8). The owner sent it on Dec 17 2026 ("Use this for the Duns rivver falls video", "Remove any watermarks") and confirmed the same day: "I have their permission". Their handle and opening title card are cropped out. The owner then asked for the better parts and good quality ("There are better parts of the duns river falls video you can use, and make sure the quality is good"), so it was recut from the 1304x1842 copy, opening on the wide view of the whole falls, and encoded above the usual bitrate (`QUALITY` in `scripts/encode-reel-hevc.mjs`). The owner then saw pauses in it ("There are parts in the video that have a pause"): their closing shot is a still photo with a slow zoom, and one frame near the start is repeated. Both are left out. If they ever withdraw it, put back a clip that is ours.

## Nine Mile video (Dec 17 2026)

Tour 15 plays footage of Nine Mile itself (`/media/video/nine-mile-tour-v2.mp4`, sharpened by Topaz on Dec 25 2026), from E&K Vibe's video (youtube.com/watch?v=Vdx0a3bkPAY). The owner, Dec 17 2026: "We have permison to use this for the nine mile video, anything we can use here?". Outdoor shots only: the video's own caption says no video is allowed indoors, so keep indoor footage out. Their mausoleum shot is a still photo and their title cards and captions are cropped or cut out.

## River Tubing video (Dec 17 2026)

Tour 13 plays real tubing on the White River (`/media/video/river-tubing-ocho-rios.mp4`), from Life With LRV's YouTube short (youtube.com/shorts/Mfb02BZJWr0). The owner, Dec 17 2026: "Use this for the river tubing video, we have their permission". Package 16 (Tubing + Clear Kayak) plays other moments of the same footage (`tubing-kayak-combo.mp4`, the owner the same day: "Do them").

## Luminous Lagoon Night Boat Ride (Dec 17 2026)

Owner, Dec 17 2026: "add the luminous lagoon $65 per person transportation and boat ride". In the question dialog: $65 is what Collin gets ("Collin gets $65"), from every pickup area, Negril included ("Every area, Negril too").

- **Tour 23, per person by pickup area.** Built at $65 from everywhere; hours later Collin priced it by area ("From Negril it would be 80 per person / Ocho 70 / Montego Bay 60 / Lucea $70"), and the owner kept $65 for Falmouth and Runaway Bay, which he did not name ("Keep $65 there"). Guests pay, for one: Negril $96, Ocho Rios and Lucea $84, Falmouth and Runaway Bay $78, Montego Bay $72. `tests/unit/collin-sheet.spec.ts` pins the rates.
- **The reel plays real drone footage** (`/media/video/luminous-lagoon-v2.mp4`, sharpened by Topaz on Dec 25 2026), from Royal Tours Vacations' YouTube short (youtube.com/shorts/4c18Hg0fliI). The owner sent it on Dec 17 2026: "Use this video for luminus lagoo", "We have permission". A slow zoom made from a still was turned down first ("no slow zoom, I need a real video").
- **The listing photo** is the owner's picture of a guest swimming in the glow (`/tours/collins/luminous-lagoon.jpg`), used with their permission as the owner confirmed. They are recognisable.
- The Activity Waiver names "boat rides" (LegalModal, dated Dec 17 2026), which covers it beside "swimming in natural bodies of water".
- The old lagoon tour page redirects to the new one (`next.config.mjs`), and the lagoon blog post links it.

## Six reels sharpened with Topaz (Dec 25 2026)

The owner added `TOPAZ_API_KEY` to `.env.local` and asked whether the tour reels could be sharper. He chose a three-reel test, then "Do Starlight on the 6 weakest reels": Raft + Zip, Luminous Lagoon, Nine Mile, Rick's Cafe and the two 720p cliff clips. Topaz's Starlight model (`sl-2.7`) took the exact frames each phone clip showed and returned them at 1080x1920. Each phone clip is that result at 720x1280, made with the clip's own encoder settings, so it is the same size as before and sharper. The masters and the desktop card clips did not change.

- **New file names.** Each clip was renamed with -v2, every file of it, because `/media` is cached in browsers for 30 days. The HEVC twins keep their old CRF through `QUALITY` in `scripts/encode-reel-hevc.mjs`, since a cleaner source would otherwise step down to CRF 29; the lagoon is one step lighter (27) to stay 10% under its H.264. Nine Mile's twin grew 13% (2.5 to 2.8 MB) at its own Dec 17 setting; the other five are the same size as before. How the frames were chosen is above `mobileVideo` in `lib/experiences.ts`.
- **Cost and reuse.** The test and the six reels used 84 credits; Topaz charges the low end of its estimate (Proteus 2 to 3 credits a reel, Starlight 10 to 16). The Topaz results are in `Images/topaz-starlight-2026-12-25` (gitignored). The nine good reels (4K or clean 1080p sources) were left alone, because Topaz barely changed them.
- **Not changed:** the phone size stays 720x1280. A 1080x1920 tier would be sharper but its files are 1.5 to 2.25 times larger, and it would need a new HEVC codec string.

## The share card (Dec 13 2026)

Owner, Dec 13 2026: "We need a social share card like the DR site but branded for this site, do not included prices and make sure to choose the perfect picture", then "I like it, let's use it".

- **The card** is `app/share-card.jpg` (1200x630, under 300 KB for WhatsApp), served at `/opengraph-image` by `app/opengraph-image.tsx` and drawn by `node scripts/build-share-card.mjs`. It carries the home page's headline and line, and no prices. It is the card for the home page and pages with no picture of their own (`tests/unit/share-card.spec.ts`).
- **After redrawing,** bump the card version in `app/opengraph-image.tsx` and the `?v=` on blog, partner, connect and giveaway.
- **Photo:** Pexels 11820459, fishing boats with "Port Antonio" lettered on one. Do not use 11820457 (the raft photo) for cards or ads: up close one of the women appears topless. It is still on the Bamboo Rafting + Zipline tour, the partner page and some blog posts; swapping it is the owner's call (asked Dec 13 2026).
