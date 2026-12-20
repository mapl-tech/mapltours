import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { priceTourCart } from '@/lib/checkout-pricing'
import { areaPickups } from '@/lib/area-pickups'
import { PICKUP_PLACES } from '@/components/checkout/one-page/pickup-places'
import { TOUR_ZONES } from '@/lib/tour-zones'
import { bookingProof } from '@/lib/confirm-proof-server'
import { PROOF_COOKIE } from '@/lib/confirm-proof'
import { PAYMENT_STATE_UNKNOWN } from '@/lib/already-paid'
// vi.mock calls are hoisted above this import by vitest, so the handler loads over the fakes.
import { POST } from '@/app/api/checkout/route'

/**
 * Drives the real tour checkout handler over a small STATEFUL fake of
 * PostgREST and Stripe (adapted from the batch review's reward-conflict
 * probe), so the branches that only matter across two requests actually run:
 * the waiver refusal and stamp, the reward reservation against an edited
 * cart, supersede of a pending / declined / already-canceled row, and the
 * verified attach losing its row while the intent was being minted.
 *
 * The fake keeps real row state: the pending (cart_hash, booking_type)
 * unique index answers 23505, conditional updates only touch matching rows,
 * and Stripe refuses to cancel an intent that is canceled, processing or
 * succeeded, exactly the cases the route has to route on.
 */

type Row = Record<string, unknown>

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  seq: 0,
  intents: new Map<string, { id: string; client_secret: string; status: string; amount: number; metadata: Record<string, string> }>(),
  idem: new Map<string, string>(),
  /** Every intent the route asked Stripe to cancel (and Stripe accepted). */
  canceled: [] as string[],
  /** Booking ids releaseGiftClaim was called for. */
  released: [] as string[],
  user: null as { id: string } | null,
  hasWaiver: true,
  giftBalanceCents: 0,
  /** Booking ids the ops calendar sync was asked to add. */
  calendar: [] as string[],
  /** How the calendar answers: fine, a failure, a throw, or never. */
  calendarMode: 'ok' as 'ok' | 'fail' | 'throw' | 'hang',
  /** Runs right after Stripe mints an intent: the window the verified attach guards. */
  onCreate: null as ((pi: { metadata: Record<string, string> }) => void) | null,
  /** Makes a matching UPDATE fail with a database error. */
  failUpdate: null as ((table: string, patch: Record<string, unknown>) => boolean) | null,
  /** Makes a matching read fail with a database error. */
  failSelect: null as ((table: string) => boolean) | null,
}))

vi.mock('stripe', () => {
  class StripeError extends Error {
    code?: string
  }
  const missing = (id: string) => {
    const e = new StripeError(`No such payment_intent: '${id}'`)
    e.code = 'resource_missing'
    return e
  }
  const PAYABLE = ['requires_payment_method', 'requires_confirmation', 'requires_action']
  class Stripe {
    static errors = { StripeError }
    paymentIntents = {
      create: async (params: Record<string, unknown>, opts?: { idempotencyKey?: string }) => {
        const key = opts?.idempotencyKey
        if (key && db.idem.has(key)) return db.intents.get(db.idem.get(key)!)!
        const id = `pi_${++db.seq}`
        const pi = {
          id,
          client_secret: `${id}_secret`,
          status: 'requires_payment_method',
          amount: Number(params.amount),
          metadata: { ...(params.metadata as Record<string, string>) },
        }
        db.intents.set(id, pi)
        if (key) db.idem.set(key, id)
        db.onCreate?.(pi)
        return pi
      },
      retrieve: async (id: string) => {
        const pi = db.intents.get(id)
        if (!pi) throw missing(id)
        return pi
      },
      update: async (id: string, p: { amount?: number; metadata?: Record<string, string> }) => {
        const pi = db.intents.get(id)
        if (!pi) throw missing(id)
        if (!PAYABLE.includes(pi.status)) throw new StripeError(`cannot update a PaymentIntent in status ${pi.status}`)
        if (p.amount != null) pi.amount = p.amount
        for (const [k, v] of Object.entries(p.metadata ?? {})) {
          if (v === '') delete pi.metadata[k]
          else pi.metadata[k] = v
        }
        return pi
      },
      cancel: async (id: string) => {
        const pi = db.intents.get(id)
        if (!pi) throw missing(id)
        if (['succeeded', 'processing', 'canceled'].includes(pi.status)) {
          throw new StripeError(`You cannot cancel this PaymentIntent because it has a status of ${pi.status}.`)
        }
        pi.status = 'canceled'
        db.canceled.push(id)
        return pi
      },
    }
  }
  return { default: Stripe }
})

vi.mock('@/lib/rate-limit', () => ({ rateLimit: () => false, getIp: () => '203.0.113.9' }))
// Which tours are paused (lib/tour-pause) is set per test here: the price pins
// below run every tour through the real route, a paused one included, so
// they keep holding while it is paused and the day it comes back. The pause
// itself is tested against the route in its own block at the end.
const pause = vi.hoisted(() => ({ ids: new Set<number>() }))
vi.mock('@/lib/tour-pause', async (orig) => ({
  ...(await orig<typeof import('@/lib/tour-pause')>()),
  isTourPaused: (id: number | null | undefined) => typeof id === 'number' && pause.ids.has(id),
}))
vi.mock('@/lib/checkout-schema', () => ({
  assertCheckoutSchema: async () => ({ hasAttribution: false, hasPickupTime: false, hasCoupon: true, hasWaiver: db.hasWaiver }),
  SchemaNotReadyError: class extends Error {},
}))
vi.mock('@/lib/gift-redemption', () => ({
  claimGiftCard: async (_s: unknown, _code: string, capCents: number, bookingId: string) => {
    if (!db.giftBalanceCents) return { ok: false, message: 'That gift card has no balance left.' }
    const amountCents = Math.min(db.giftBalanceCents, capCents)
    ;(db.tables.gift_card_redemptions ??= []).push({
      id: `gr_${++db.seq}`, booking_id: bookingId, gift_card_id: 'gc_1', status: 'reserved', amount: amountCents / 100,
    })
    return { ok: true, claim: { amountCents, amount: amountCents / 100, giftCardId: 'gc_1' } }
  },
  releaseGiftClaim: async (_s: unknown, bookingId: string) => {
    db.released.push(bookingId)
    for (const r of db.tables.gift_card_redemptions ?? []) {
      if (r.booking_id === bookingId && r.status === 'reserved') r.status = 'released'
    }
  },
  settleGiftClaim: async () => {},
}))
vi.mock('@/lib/email/booking', () => ({
  maybeSendTravelerConfirmation: async () => ({ ok: true }),
  maybeSendOperatorAlert: async () => ({ ok: true }),
  resolveOpsRecipients: () => [],
}))
vi.mock('@/lib/booking-items', () => ({ replaceBookingItems: async () => ({ error: null }) }))
vi.mock('@/lib/email/send', () => ({ sendEmail: async () => ({ ok: true }), operatorAlertRecipients: () => [] }))
vi.mock('@/lib/coupon-redemption', () => ({ consumeCoupon: async () => ({ ok: true }) }))
vi.mock('@/lib/google-calendar', () => ({
  syncBookingToCalendar: (b: { id: string; status?: string }) => {
    db.calendar.push(b.id)
    if (db.calendarMode === 'throw') throw new Error('google exploded')
    if (db.calendarMode === 'hang') return new Promise(() => {})
    return Promise.resolve(db.calendarMode === 'fail' ? { ok: false, reason: 'insert 500' } : { ok: true })
  },
}))

// ── a small stateful PostgREST fake ──
type Pred = (r: Row) => boolean
function atom(expr: string): Pred {
  const [col, op, ...rest] = expr.split('.')
  const raw = rest.join('.')
  const val = raw === 'null' ? null : raw
  if (op === 'eq') return (r) => String(r[col]) === String(val)
  if (op === 'is') return (r) => (r[col] ?? null) === val
  throw new Error(`fake PostgREST: unsupported op ${op}`)
}
function splitTop(s: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  if (cur) out.push(cur)
  return out
}
function orExpr(s: string): Pred {
  const parts = splitTop(s).map((p) => (p.startsWith('and(') ? andExpr(p.slice(4, -1)) : atom(p)))
  return (r) => parts.some((p) => p(r))
}
function andExpr(s: string): Pred {
  const parts = splitTop(s).map((p) => (p.startsWith('or(') ? orExpr(p.slice(3, -1)) : atom(p)))
  return (r) => parts.every((p) => p(r))
}
function builder(table: string) {
  const rows = (db.tables[table] ??= [])
  const preds: Pred[] = []
  let op: 'select' | 'insert' | 'update' | 'delete' = 'select'
  let payload: Row = {}
  let cols = ''
  let lim = Infinity
  const run = (): { data: Row[] | null; error: { code?: string; message: string } | null } => {
    if (op === 'insert') {
      const r: Row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...payload }
      if (
        table === 'bookings' && r.status === 'pending' &&
        rows.some((x) => x.status === 'pending' && x.cart_hash === r.cart_hash && x.booking_type === r.booking_type)
      ) {
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }
      }
      rows.push(r)
      return { data: [r], error: null }
    }
    if (op === 'update' && db.failUpdate?.(table, payload)) {
      return { data: null, error: { code: '08006', message: 'connection failure' } }
    }
    if (op === 'select' && db.failSelect?.(table)) return { data: null, error: { code: '08006', message: 'connection failure' } }
    const hit = rows.filter((r) => preds.every((p) => p(r))).slice(0, lim)
    if (op === 'update') {
      hit.forEach((r) => Object.assign(r, payload))
      return { data: hit, error: null }
    }
    if (op === 'delete') {
      hit.forEach((r) => rows.splice(rows.indexOf(r), 1))
      return { data: hit, error: null }
    }
    const withEmbed = cols.includes('bookings!')
      ? hit.map((r) => ({ ...r, bookings: (db.tables.bookings ?? []).find((b) => b.id === r.used_on_booking_id) ?? null }))
      : hit
    return { data: withEmbed, error: null }
  }
  const b: Record<string, unknown> = {}
  const ch = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => {
    fn(...a)
    return b
  }
  Object.assign(b, {
    select: ch((c?: string) => { if (op === 'select') cols = String(c ?? '') }),
    insert: ch((r: Row) => { op = 'insert'; payload = r }),
    update: ch((r: Row) => { op = 'update'; payload = r }),
    delete: ch(() => { op = 'delete' }),
    eq: ch((c: string, v: unknown) => { preds.push((r) => String(r[c]) === String(v)) }),
    neq: ch((c: string, v: unknown) => { preds.push((r) => String(r[c]) !== String(v)) }),
    in: ch((c: string, v: unknown[]) => { preds.push((r) => v.map(String).includes(String(r[c]))) }),
    is: ch((c: string, v: unknown) => { preds.push((r) => (r[c] ?? null) === v) }),
    not: ch(() => {}),
    or: ch((s: string) => { preds.push(orExpr(s)) }),
    order: ch(() => {}),
    limit: ch((n: number) => { lim = n }),
    maybeSingle: async () => {
      const r = run()
      return { data: r.data?.[0] ?? null, error: r.error }
    },
    single: async () => {
      const r = run()
      const d = r.data?.[0] ?? null
      return { data: d, error: r.error ?? (d ? null : { message: 'no row' }) }
    },
    then: (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, err),
  })
  return b
}
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: (t: string) => builder(t) }) }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    from: (t: string) => builder(t),
  }),
}))

// ── fixtures ──
const DATE = '2027-06-15'
const cart = (travelers: number) => [{ id: 1, title: 'x', destination: 'x', travelers, date: DATE, price: 0 }]
const total = (travelers: number, pct = 0) =>
  priceTourCart([{ id: 1, travelers, date: DATE }], {}, { rewardPercent: pct, zone: 'ocho_rios' }).total
const cents = (usd: number) => Math.round(usd * 100)
// Dunn's River (tour 1) is priced by pickup area since Nov 12 2026: a
// listed Ocho Rios hotel prices it from the Ocho Rios zone, here and in the route.
const customer = { email: 'guest@example.com', firstName: 'Guest', lastName: 'Example', phone: '+1 555 0100', pickup: 'Moon Palace Jamaica, Ocho Rios' }

const bookingRow = (id: string) => (db.tables.bookings ?? []).find((b) => b.id === id)!
const intentOf = (bookingId: string) => db.intents.get(String(bookingRow(bookingId).stripe_payment_id))!
const reward = () => db.tables.user_rewards[0]
const redemption = (bookingId: string) => (db.tables.gift_card_redemptions ?? []).find((r) => r.booking_id === bookingId)

function post(body: Record<string, unknown>, cookie?: string) {
  return POST(new NextRequest('http://localhost/api/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  }))
}
/** The payment went through and the webhook landed. */
const settle = (bookingId: string) => { intentOf(bookingId).status = 'succeeded'; bookingRow(bookingId).status = 'paid' }
const payable = () => Array.from(db.intents.values()).filter((p) => p.status === 'requires_payment_method')

beforeEach(() => {
  db.tables = {
    user_rewards: [{ id: 'r1', user_id: 'u1', percent: 5, status: 'available', used_on_booking_id: null, created_at: '2026-09-01T00:00:00Z' }],
  }
  db.seq = 0
  db.intents.clear()
  db.idem.clear()
  db.canceled = []
  db.released = []
  db.user = null
  db.hasWaiver = true
  db.giftBalanceCents = 0
  db.calendar = []
  db.calendarMode = 'ok'
  db.onCreate = null
  db.failUpdate = null
  db.failSelect = null
})

describe('POST /api/checkout: the liability waiver', () => {
  it('refuses a request that carries the waiver unticked, before any row or intent exists', async () => {
    for (const waiverAccepted of [false, 'true', null]) {
      const res = await post({ amount: total(2), items: cart(2), customer, waiverAccepted })
      expect(res.status).toBe(400)
      expect((await res.json()).error).toMatch(/participation waiver/)
    }
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('stamps waiver_accepted_at on the booking when the guest ticked it', async () => {
    const before = Date.now()
    const res = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const data = await res.json()
    expect(res.status).toBe(200)
    const stamp = bookingRow(data.bookingId).waiver_accepted_at as string
    expect(typeof stamp).toBe('string')
    expect(Date.parse(stamp)).toBeGreaterThanOrEqual(before - 1000)
  })

  it('lets the quiet save through unstamped, then stamps the same row when Pay sends the tick', async () => {
    const save = await post({ amount: total(2), items: cart(2), customer })
    const saved = await save.json()
    expect(save.status).toBe(200)
    expect(bookingRow(saved.bookingId).waiver_accepted_at).toBeUndefined()

    const pay = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const paid = await pay.json()
    expect(pay.status).toBe(200)
    expect(paid.bookingId).toBe(saved.bookingId) // same cart, same pending row
    expect(paid.clientSecret).toBe(saved.clientSecret) // and the same intent
    expect(typeof bookingRow(saved.bookingId).waiver_accepted_at).toBe('string')
    expect(db.tables.bookings).toHaveLength(1)
    expect(db.intents.size).toBe(1)
  })

  it('skips the stamp, rather than failing, when the column is not deployed yet', async () => {
    db.hasWaiver = false
    const res = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    expect(res.status).toBe(200)
    expect(bookingRow((await res.json()).bookingId).waiver_accepted_at).toBeUndefined()
  })
})

describe('POST /api/checkout: a signed-in guest edits the cart after the quiet save', () => {
  beforeEach(() => { db.user = { id: 'u1' } })

  it('without supersedeBookingId answers 409 rewardConflict and takes the reward from nobody', async () => {
    const a = await post({ amount: total(2, 5), items: cart(2), customer, applyReward: true })
    const aj = await a.json()
    expect(a.status).toBe(200)
    expect(reward()).toMatchObject({ status: 'reserved', used_on_booking_id: aj.bookingId })

    const b = await post({ amount: total(3, 5), items: cart(3), customer, applyReward: true, waiverAccepted: true })
    const bj = await b.json()
    expect(b.status).toBe(409)
    expect(bj.rewardConflict).toBe(true)
    expect(bj.bookingId).toBeTruthy()
    expect(bj.bookingId).not.toBe(aj.bookingId)
    // The quiet-save row keeps its reservation and its live intent; the new
    // row got no intent and no hold; nothing was handed back from anyone.
    expect(reward()).toMatchObject({ status: 'reserved', used_on_booking_id: aj.bookingId })
    expect(bookingRow(aj.bookingId).status).toBe('pending')
    expect(intentOf(aj.bookingId).status).toBe('requires_payment_method')
    expect(bookingRow(bj.bookingId).stripe_payment_id).toBeUndefined()
    expect(db.intents.size).toBe(1)
    expect(db.canceled).toEqual([])
    expect(db.released).toEqual([])
  })

  it('with supersedeBookingId moves the reward to the new booking and charges the discounted amount', async () => {
    const a = await post({ amount: total(2, 5), items: cart(2), customer, applyReward: true })
    const aj = await a.json()
    const b = await post({
      amount: total(3, 5), items: cart(3), customer, applyReward: true, waiverAccepted: true, supersedeBookingId: aj.bookingId,
    })
    const bj = await b.json()
    expect(b.status).toBe(200)
    expect(total(3, 5)).toBeLessThan(total(3))
    expect(bj.amountDue).toBeCloseTo(total(3, 5), 2)
    expect(intentOf(bj.bookingId).amount).toBe(cents(total(3, 5)))
    expect(intentOf(bj.bookingId).metadata.reward_id).toBe('r1')
    expect(reward()).toMatchObject({ status: 'reserved', used_on_booking_id: bj.bookingId })
    // The abandoned row and its intent are dead, and its gift claim was handed back.
    expect(bookingRow(aj.bookingId).status).toBe('canceled')
    expect(intentOf(aj.bookingId).status).toBe('canceled')
    expect(db.released).toContain(aj.bookingId)
  })

  it('treats a superseded intent that is ALREADY canceled as dead: the row dies and the reward moves', async () => {
    const a = await post({ amount: total(2, 5), items: cart(2), customer, applyReward: true })
    const aj = await a.json()
    // Canceled out of band (another tab, the stale sweep); its webhook has not landed.
    intentOf(aj.bookingId).status = 'canceled'

    const b = await post({
      amount: total(3, 5), items: cart(3), customer, applyReward: true, waiverAccepted: true, supersedeBookingId: aj.bookingId,
    })
    const bj = await b.json()
    expect(b.status).toBe(200)
    expect(bj.rewardConflict).toBeUndefined()
    expect(bj.amountDue).toBeCloseTo(total(3, 5), 2)
    expect(bookingRow(aj.bookingId).status).toBe('canceled')
    expect(db.released).toContain(aj.bookingId)
    expect(reward()).toMatchObject({ status: 'reserved', used_on_booking_id: bj.bookingId })
  })
})

describe('POST /api/checkout: supersedeBookingId', () => {
  it('cancels a superseded PENDING row and its intent, and hands its gift claim back', async () => {
    db.giftBalanceCents = 5000
    const a = await post({ amount: total(2), items: cart(2), customer, giftCode: 'MAPL-GIFT-0001' })
    const aj = await a.json()
    expect(a.status).toBe(200)
    expect(redemption(aj.bookingId)?.status).toBe('reserved')

    const b = await post({ amount: total(3), items: cart(3), customer, giftCode: 'MAPL-GIFT-0001', waiverAccepted: true, supersedeBookingId: aj.bookingId })
    const bj = await b.json()
    expect(b.status).toBe(200)
    expect(bookingRow(aj.bookingId).status).toBe('canceled')
    expect(intentOf(aj.bookingId).status).toBe('canceled')
    expect(redemption(aj.bookingId)?.status).toBe('released')
    // The same card is then drawn afresh for the edited cart.
    expect(redemption(bj.bookingId)?.status).toBe('reserved')
    expect(intentOf(bj.bookingId).amount).toBe(cents(total(3)) - 5000)
  })

  it('cancels a superseded FAILED (declined) row too: its intent was still payable', async () => {
    const a = await post({ amount: total(2), items: cart(2), customer })
    const aj = await a.json()
    bookingRow(aj.bookingId).status = 'failed' // the payment_failed webhook

    const b = await post({ amount: total(3), items: cart(3), customer, waiverAccepted: true, supersedeBookingId: aj.bookingId })
    expect(b.status).toBe(200)
    expect(bookingRow(aj.bookingId).status).toBe('canceled')
    expect(intentOf(aj.bookingId).status).toBe('canceled')
    expect(db.released).toContain(aj.bookingId)
  })

  it('treats an already-canceled intent as dead and returns the gift claim', async () => {
    db.giftBalanceCents = 5000
    const a = await post({ amount: total(2), items: cart(2), customer, giftCode: 'MAPL-GIFT-0001' })
    const aj = await a.json()
    intentOf(aj.bookingId).status = 'canceled'

    const b = await post({ amount: total(3), items: cart(3), customer, waiverAccepted: true, supersedeBookingId: aj.bookingId })
    expect(b.status).toBe(200)
    expect(bookingRow(aj.bookingId).status).toBe('canceled')
    expect(redemption(aj.bookingId)?.status).toBe('released')
  })

  it('refuses a second intent when the superseded one has already succeeded', async () => {
    const a = await post({ amount: total(2), items: cart(2), customer })
    const aj = await a.json()
    intentOf(aj.bookingId).status = 'succeeded' // paid, webhook not landed yet

    const b = await post({ amount: total(3), items: cart(3), customer, waiverAccepted: true, supersedeBookingId: aj.bookingId })
    const bj = await b.json()
    expect(b.status).toBe(200)
    expect(bj).toMatchObject({ alreadyPaid: true, bookingId: aj.bookingId })
    expect(db.intents.size).toBe(1) // no second intent
    expect(bookingRow(aj.bookingId).status).toBe('pending') // left for its own webhook
    const fresh = (db.tables.bookings ?? []).find((r) => r.id !== aj.bookingId)!
    expect(fresh.status).toBe('canceled')
    expect(db.released).toEqual([])
  })

  it('never touches a row that belongs to a different guest', async () => {
    const a = await post({ amount: total(2), items: cart(2), customer })
    const aj = await a.json()
    const b = await post({
      amount: total(3), items: cart(3), customer: { ...customer, email: 'someone.else@example.com' }, waiverAccepted: true, supersedeBookingId: aj.bookingId,
    })
    expect(b.status).toBe(200)
    expect(bookingRow(aj.bookingId).status).toBe('pending')
    expect(intentOf(aj.bookingId).status).toBe('requires_payment_method')
    expect(db.released).not.toContain(aj.bookingId)
  })
})

// Dec 17 2026: the twin of the ride route's block of the same name. A browser that lost Stripe's answer to a payment that
// went through asked again, naming the booking it held, and the route minted a second intent for a trip already paid.
describe('POST /api/checkout: the page names a booking it has already paid for', () => {
  const trip = (travelers: number, extra: Record<string, unknown> = {}) => ({ amount: total(travelers), items: cart(travelers), customer, waiverAccepted: true, ...extra })
  const paidTrip = async () => {
    const aj = await (await post(trip(2))).json()
    settle(aj.bookingId)
    return String(aj.bookingId)
  }

  it('the same trip again: answered as paid, no second booking, no second intent', async () => {
    const a = await paidTrip()
    const res = await post(trip(2, { supersedeBookingId: a }))
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data).toMatchObject({ alreadyPaid: true, bookingId: a })
    expect(data.clientSecret).toBeUndefined()
    expect(db.intents.size).toBe(1)
    expect(db.tables.bookings).toHaveLength(1)
    expect(bookingRow(a).status).toBe('paid')
  })

  it('the quiet save arriving just after the payment leaves no unpaid twin to be emailed about', async () => {
    const a = await paidTrip()
    const { waiverAccepted: _tick, ...quiet } = trip(2, { supersedeBookingId: a })
    void _tick
    expect(await (await post(quiet)).json()).toMatchObject({ alreadyPaid: true, bookingId: a })
    expect(db.tables.bookings).toHaveLength(1)
  })

  it('a trip changed after the lost answer: still paid once, and they are shown the one they paid for', async () => {
    const a = await paidTrip()
    expect(await (await post(trip(3, { supersedeBookingId: a }))).json()).toMatchObject({ alreadyPaid: true, bookingId: a })
    expect(payable()).toEqual([])
  })

  it('asked before the codes are: a one-use code the first payment used up must not send them on at full price', async () => {
    const a = await paidTrip()
    expect((await (await post(trip(2, { couponCode: 'USEDUP5' }))).json()).couponCode).toBe(true)
    expect(await (await post(trip(2, { couponCode: 'USEDUP5', supersedeBookingId: a }))).json()).toMatchObject({ alreadyPaid: true, bookingId: a })
  })

  it('the webhook landing while the request is being answered: the row it made is dropped, nothing is payable', async () => {
    const aj = await (await post(trip(2))).json()
    intentOf(aj.bookingId).status = 'succeeded'
    const rows = db.tables.bookings
    const push = rows.push.bind(rows)
    rows.push = (...r: Row[]) => { bookingRow(aj.bookingId).status = 'paid'; return push(...r) }
    const data = await (await post(trip(3, { supersedeBookingId: aj.bookingId }))).json()
    expect(data).toMatchObject({ alreadyPaid: true, bookingId: aj.bookingId })
    expect(rows.filter((r) => r.id !== aj.bookingId).map((r) => r.status)).toEqual(['canceled'])
    expect(payable()).toEqual([])
  })

  it('an email corrected in between: the browser still holds the proof of the booking, so it is still theirs', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key' // what the proof is signed from
    const a = await paidTrip()
    const fixed = { ...customer, email: 'guest.fixed@example.com' }
    expect(await (await post(trip(2, { customer: fixed, supersedeBookingId: a }), `${PROOF_COOKIE}=${bookingProof(a)}`)).json()).toMatchObject({ alreadyPaid: true, bookingId: a })
    expect(payable()).toEqual([])
  })

  it('another guest naming it, with neither the email nor the proof, books their own trip and learns nothing', async () => {
    const a = await paidTrip()
    const data = await (await post(trip(2, { customer: { ...customer, email: 'someone.else@example.com' }, supersedeBookingId: a }))).json()
    expect(data.alreadyPaid).toBeUndefined()
    expect(data.bookingId).not.toBe(a)
    expect(data.clientSecret).toBeTruthy()
  })

  it('a second trip booked on purpose, from a page of its own, names nothing and is sold as ever', async () => {
    const a = await paidTrip()
    const data = await (await post(trip(2))).json()
    expect(data.alreadyPaid).toBeUndefined()
    expect(data.bookingId).not.toBe(a)
    expect(payable()).toHaveLength(1)
  })

  it('when the named booking cannot be read, no money is taken on a guess', async () => {
    const a = await paidTrip()
    db.failSelect = (t) => t === 'bookings'
    const res = await post(trip(2, { supersedeBookingId: a }))
    expect(res.status).toBe(503)
    expect((await res.json()).error).toBe(PAYMENT_STATE_UNKNOWN)
    expect(db.intents.size).toBe(1)
    expect(db.tables.bookings).toHaveLength(1)
  })

  it('a refunded trip can be booked again from the same page', async () => {
    const a = await paidTrip()
    bookingRow(a).status = 'refunded'
    const data = await (await post(trip(2, { supersedeBookingId: a }))).json()
    expect(data.alreadyPaid).toBeUndefined()
    expect(data.clientSecret).toBeTruthy()
  })
})

// The same lost answer, with a gift card that covered the whole trip: it was settled inside the request whose answer
// never arrived, so the page has no booking to name, and the card it asks with again is now empty.
describe('POST /api/checkout: a trip a gift card has just settled, asked for again', () => {
  const covered = async () => {
    db.giftBalanceCents = 100_000
    const aj = await (await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true, giftCode: 'MAPL-GIFT-0001' })).json()
    expect(aj.fullyCoveredByGift).toBe(true)
    db.giftBalanceCents = 0
    return String(aj.bookingId)
  }
  const again = (travelers: number) => post({ amount: total(travelers), items: cart(travelers), customer, waiverAccepted: true, giftCode: 'MAPL-GIFT-0001' })

  it('is answered with its confirmation, not with an empty card and the full price', async () => {
    const a = await covered()
    expect(await (await again(2)).json()).toMatchObject({ alreadyPaid: true, bookingId: a })
    expect(db.intents.size).toBe(0)
    expect((db.tables.bookings ?? []).filter((r) => r.id !== a).map((r) => r.status)).toEqual(['canceled'])
  })

  it('a different trip, or the same one later, with the empty card: the card is what is wrong, as before', async () => {
    const a = await covered()
    expect(await (await again(3)).json()).toMatchObject({ giftCode: true })
    bookingRow(a).paid_at = new Date(Date.now() - 11 * 60_000).toISOString()
    expect(await (await again(2)).json()).toMatchObject({ giftCode: true })
  })
})

describe('POST /api/checkout: declined twins of the same cart', () => {
  it('a fresh tab re-POSTing a declined cart cancels the old row and its still-payable intent', async () => {
    const a = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const aj = await a.json()
    bookingRow(aj.bookingId).status = 'failed' // declined; Stripe leaves the intent payable

    const b = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const bj = await b.json()
    expect(b.status).toBe(200)
    expect(bj.bookingId).not.toBe(aj.bookingId)
    expect(bookingRow(aj.bookingId).status).toBe('canceled')
    expect(intentOf(aj.bookingId).status).toBe('canceled')
    const payable = Array.from(db.intents.values()).filter((p) => p.status === 'requires_payment_method')
    expect(payable.map((p) => p.id)).toEqual([bookingRow(bj.bookingId).stripe_payment_id])
  })

  it('a twin whose intent has settled: answered as paid, no second payable intent (was a second charge)', async () => {
    const a = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const aj = await a.json()
    bookingRow(aj.bookingId).status = 'failed' // a late decline webhook, after the retry paid
    intentOf(aj.bookingId).status = 'succeeded'
    const intentsBefore = db.intents.size

    const b = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const bj = await b.json()
    expect(b.status).toBe(200)
    expect(bj).toMatchObject({ alreadyPaid: true, bookingId: aj.bookingId })
    expect(bj.clientSecret).toBeUndefined()
    expect(db.intents.size).toBe(intentsBefore)
    expect(bookingRow(aj.bookingId).status).toBe('failed') // the webhook's to settle
    const fresh = (db.tables.bookings ?? []).filter((r) => r.id !== aj.bookingId)
    expect(fresh.every((r) => r.status === 'canceled')).toBe(true)
  })

  it('a twin whose intent is still processing: 409 paymentProcessing, no second payable intent', async () => {
    const a = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const aj = await a.json()
    bookingRow(aj.bookingId).status = 'failed'
    intentOf(aj.bookingId).status = 'processing'
    const intentsBefore = db.intents.size

    const b = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    const bj = await b.json()
    expect(b.status).toBe(409)
    expect(bj).toMatchObject({ paymentProcessing: true, bookingId: aj.bookingId })
    expect(db.intents.size).toBe(intentsBefore)
  })
})

describe('POST /api/checkout: the verified attach', () => {
  beforeEach(() => {
    db.user = { id: 'u1' }
    db.giftBalanceCents = 5000
  })
  const body = () => ({ amount: total(2, 5), items: cart(2), customer, applyReward: true, giftCode: 'MAPL-GIFT-0001', waiverAccepted: true })

  it('booking canceled while the intent was minted: 409, the intent dies, gift and reward go back', async () => {
    db.onCreate = (pi) => { bookingRow(pi.metadata.booking_id).status = 'canceled' }
    const res = await post(body())
    const data = await res.json()
    expect(res.status).toBe(409)
    expect(data.error).toBe('This booking can no longer be paid for. Please start a new one.')
    expect(data.bookingId).toBeTruthy()
    expect(Array.from(db.intents.values()).map((p) => p.status)).toEqual(['canceled'])
    expect(bookingRow(data.bookingId).stripe_payment_id).toBeUndefined()
    expect(redemption(data.bookingId)?.status).toBe('released')
    expect(reward()).toMatchObject({ status: 'available', used_on_booking_id: null })
  })

  it('booking paid while the intent was minted: alreadyPaid, the new intent dies, nothing is handed back', async () => {
    db.onCreate = (pi) => { bookingRow(pi.metadata.booking_id).status = 'paid' }
    const res = await post(body())
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.alreadyPaid).toBe(true)
    expect(data.clientSecret).toBeUndefined()
    expect(Array.from(db.intents.values()).map((p) => p.status)).toEqual(['canceled'])
    expect(db.released).toEqual([])
    expect(redemption(data.bookingId)?.status).toBe('reserved')
    expect(reward()).toMatchObject({ status: 'reserved', used_on_booking_id: data.bookingId })
  })

  it('attach write errors: 500, the intent dies, gift and reward go back', async () => {
    db.failUpdate = (table, patch) => table === 'bookings' && 'stripe_payment_id' in patch
    const res = await post(body())
    const data = await res.json()
    expect(res.status).toBe(500)
    expect(data.error).toBe('Could not attach payment intent')
    expect(data.bookingId).toBeTruthy()
    expect(data.clientSecret).toBeUndefined()
    expect(Array.from(db.intents.values()).map((p) => p.status)).toEqual(['canceled'])
    expect(redemption(data.bookingId)?.status).toBe('released')
    expect(reward()).toMatchObject({ status: 'available', used_on_booking_id: null })
  })
})

describe('POST /api/checkout: guest-facing refusals', () => {
  it('asks for a valid email without an em dash', async () => {
    const res = await post({ amount: total(2), items: cart(2), customer: { ...customer, email: 'not-an-email' }, waiverAccepted: true })
    const data = await res.json()
    expect(res.status).toBe(400)
    expect(data.error).toBe('A valid email address is required, your confirmation is sent there.')
    expect(db.tables.bookings ?? []).toHaveLength(0)
  })

  it('refuses a day over the hour cap in two plain sentences', async () => {
    // 2 + 2 + 1.5 + 3 hours on one date.
    const lines = [1, 2, 3, 5].map((id) => ({ id, travelers: 2, date: DATE }))
    const amount = priceTourCart(lines, {}, { zone: 'ocho_rios' }).total
    const res = await post({
      amount, items: lines.map((l) => ({ ...l, title: 'x', destination: 'x', price: 0 })), customer, waiverAccepted: true,
    })
    const data = await res.json()
    expect(res.status).toBe(400)
    expect(data.error).toBe('That day runs past 8 hours once the drives between the tours are counted. Please split the trip across separate days.')
    expect(data.error).not.toMatch(/—/)
  })

  // Dunn's River, the Blue Hole, the horseback stable and the tubing: 7.5
  // hours at the tours, every one sold from Ocho Rios. Driven in that order
  // the road between them adds 50 minutes (lib/drive-times); Dunn's River,
  // the stable, the tubing, then the Blue Hole adds 30, exactly 8 hours.
  const dayOf = (ids: number[]) => ids.map((id) => ({ id, travelers: 2, date: DATE }))
  const send = (ids: number[]) => post({
    amount: priceTourCart(dayOf(ids), {}, { zone: 'ocho_rios' }).total,
    items: dayOf(ids).map((l) => ({ ...l, title: 'x', destination: 'x', price: 0 })),
    customer, waiverAccepted: true,
  })

  it('refuses a day the drives between the tours take past 8 hours, and makes nothing', async () => {
    const res = await send([1, 2, 8, 13])
    const data = await res.json()
    expect(res.status).toBe(400)
    expect(data.error).toBe('That day runs past 8 hours once the drives between the tours are counted. Please split the trip across separate days.')
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('takes the same tours in an order that fits in 8 hours', async () => {
    const res = await send([1, 8, 13, 2])
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.clientSecret).toBeTruthy()
    expect(db.tables.bookings ?? []).toHaveLength(1)
  })
})

/**
 * A booking the gift card settles has no PaymentIntent, so the Stripe
 * webhook, the only other place paid bookings reach the ops calendar, never
 * runs for it (recheck N3, Sept 2026). The route adds it itself, time-boxed
 * and never fatal.
 */
describe('POST /api/checkout: a booking the gift card settles reaches the ops calendar', () => {
  const settle = () => post({ amount: total(2), items: cart(2), customer, giftCode: 'MAPL-GIFT-0001', waiverAccepted: true })

  it('in full: paid, emailed and added to the calendar, with no intent', async () => {
    db.giftBalanceCents = cents(total(2))
    const res = await settle()
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.fullyCoveredByGift).toBe(true)
    expect(bookingRow(data.bookingId).status).toBe('paid')
    expect(db.intents.size).toBe(0)
    expect(db.calendar).toEqual([data.bookingId])
  })

  it('with a remainder under 50 cents absorbed: the same', async () => {
    db.giftBalanceCents = cents(total(2)) - 30
    const res = await settle()
    const data = await res.json()
    expect(data.fullyCoveredByGift).toBe(true)
    expect(db.intents.size).toBe(0)
    expect(db.calendar).toEqual([data.bookingId])
  })

  it('a card payment is left to the webhook, not synced here', async () => {
    const res = await post({ amount: total(2), items: cart(2), customer, waiverAccepted: true })
    expect((await res.json()).clientSecret).toBeTruthy()
    expect(db.calendar).toEqual([])
  })

  it('a calendar that fails or throws never fails the settle', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const mode of ['fail', 'throw'] as const) {
      db.tables.bookings = []
      db.calendar = []
      db.calendarMode = mode
      db.giftBalanceCents = cents(total(2))
      const res = await settle()
      const data = await res.json()
      expect(res.status).toBe(200)
      expect(data.fullyCoveredByGift).toBe(true)
      expect(db.calendar).toEqual([data.bookingId])
    }
    expect(errors.mock.calls.some((c) => String(c[1]).includes('ops calendar event NOT added'))).toBe(true)
    errors.mockRestore()
  })

  it('a calendar that hangs is cut off at the time box, and the guest still gets the answer', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    db.calendarMode = 'hang'
    db.giftBalanceCents = cents(total(2))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const pending = settle()
      await vi.advanceTimersByTimeAsync(3_100)
      const res = await pending
      expect(res.status).toBe(200)
      expect((await res.json()).fullyCoveredByGift).toBe(true)
    } finally {
      vi.useRealTimers()
      errors.mockRestore()
    }
  })
})

describe('POST /api/checkout: tours priced by where the guest is staying (Nov 12 2026)', () => {
  // Dunn's River (tour 1) costs Collin a different rate from each pickup zone.
  // The refusals below are decided before the amount is compared, so they claim any real price.
  const priced = (zone: 'negril' | 'ocho_rios', travelers = 2) =>
    priceTourCart([{ id: 1, travelers, date: DATE }], {}, { zone }).total
  const at = (pickup: string, extra: Record<string, unknown> = {}) => ({ ...customer, pickup, ...extra })

  it('prices a listed place from its own zone and charges exactly that', async () => {
    const res = await post({ amount: priced('negril'), items: cart(2), customer: at('Sandals Negril Beach Resort'), waiverAccepted: true })
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(priced('negril')).toBeGreaterThan(priced('ocho_rios'))
    expect(intentOf(data.bookingId).amount).toBe(cents(priced('negril')))
    expect(bookingRow(data.bookingId).pickup).toBe('Sandals Negril Beach Resort')
  })

  it('never lets a named area undercut a place it knows: a Negril hotel claimed as Ocho Rios is refused', async () => {
    const res = await post({ amount: priced('ocho_rios'), items: cart(2), customer: at('Sandals Negril Beach Resort', { pickupArea: 'ocho_rios' }), waiverAccepted: true })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/mismatch/i)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('prices a typed hotel or villa from the area the guest chose, and stores that area beside the name', async () => {
    const res = await post({ amount: priced('negril'), items: cart(2), customer: at('Seaview Villa', { pickupArea: 'negril' }), waiverAccepted: true })
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(intentOf(data.bookingId).amount).toBe(cents(priced('negril')))
    expect(bookingRow(data.bookingId).pickup).toBe('Seaview Villa (Negril)')
  })

  it('refuses a typed place with no area, in a sentence, before any row or intent exists', async () => {
    const res = await post({ amount: priced('ocho_rios'), items: cart(2), customer: at('Seaview Villa'), waiverAccepted: true })
    expect(res.status).toBe(400)
    const { error } = await res.json()
    expect(error).toMatch(/priced by where you are staying/)
    expect(error).not.toMatch(/[–—]/)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('refuses a pickup outside every zone and says how to get a price', async () => {
    const res = await post({ amount: priced('ocho_rios'), items: cart(2), customer: at('Spanish Court Hotel, Kingston'), waiverAccepted: true })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe("Dunn's River Falls Climb is booked online only for pickups from Negril to Ocho Rios. For a pickup there, write to contact@mapltours.com and we will send you a price, or remove it from your trip.")
    expect(db.tables.bookings ?? []).toHaveLength(0)
  })

  it('leaves a tour with one price everywhere alone: Nine Mile from Kingston is sold as before', async () => {
    const items = [{ id: 15, title: 'x', destination: 'x', travelers: 2, date: DATE, price: 0 }]
    const amount = priceTourCart([{ id: 15, travelers: 2, date: DATE }], {}, {}).total
    const res = await post({ amount, items, customer: at('Spanish Court Hotel, Kingston'), waiverAccepted: true })
    expect(res.status).toBe(200)
    expect(bookingRow((await res.json()).bookingId).pickup).toBe('Spanish Court Hotel, Kingston')
  })

  it('sells Rick’s Cafe from the west only (owner, Nov 16 2026): refused from Ocho Rios before any row, sold from Negril at its own price', async () => {
    const items = [{ id: 14, title: 'x', destination: 'x', travelers: 4, date: DATE, price: 0 }]
    const amount = priceTourCart([{ id: 14, travelers: 4, date: DATE }], {}, { zone: 'negril' }).total
    expect(amount).toBe(240)
    const east = await post({ amount, items, customer: at('Sandals Ochi Beach Resort'), waiverAccepted: true })
    expect(east.status).toBe(400)
    expect((await east.json()).error).toBe("Rick's Cafe Cliff Diving & Sunset is booked online only for pickups from Negril to Montego Bay. For a pickup in Ocho Rios, write to contact@mapltours.com and we will send you a price, or remove it from your trip.")
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
    const west = await post({ amount, items, customer: at('Sandals Negril Beach Resort'), waiverAccepted: true })
    expect(west.status).toBe(200)
    expect(intentOf((await west.json()).bookingId).amount).toBe(cents(240))
  })

  // Nov 30 2026 (lib/stay-area, lib/area-pickups): checkout's pickup list now
  // opens with every hotel we know in the guest's area, the ride rate card's
  // included. A hotel only the rate card names (Riu Palace Aquarelle, where
  // Falmouth guests stay) must be priced by the real route from that area,
  // charged exactly that, and stored as the guest chose it.
  it("prices every area's rate-card-only hotels from that area and stores the name as chosen", async () => {
    const listed = new Set(PICKUP_PLACES.map((p) => p.name))
    for (const zone of TOUR_ZONES) {
      const only = areaPickups(zone).filter((name) => !listed.has(name))
      expect(only.length, `${zone} has rate-card hotels beyond the tour list`).toBeGreaterThan(0)
      const picks = [only[0], only[only.length - 1]]
      for (let i = 0; i < picks.length; i++) {
        const hotel = picks[i]
        const amount = priceTourCart([{ id: 1, travelers: 2, date: DATE }], {}, { zone }).total
        const res = await post({ amount, items: cart(2), customer: at(hotel, { email: `area-${zone}-${i}@example.com` }), waiverAccepted: true })
        const data = await res.json()
        expect(res.status, `${hotel} (${zone})`).toBe(200)
        expect(intentOf(data.bookingId).amount).toBe(cents(amount))
        expect(bookingRow(data.bookingId).pickup).toBe(hotel)
      }
    }
    expect(areaPickups('trelawny')).toContain('Riu Palace Aquarelle (Falmouth)')
  })
})

describe('POST /api/checkout: a tour priced per person by where the guest is staying (Nov 13 2026)', () => {
  // The raft (tour 3). Collin, Nov 13 2026: "$100 per person", "$90 per
  // person" from Montego Bay, "$150 per person" from Negril. It had been sold
  // at $128 for a party of up to 3, whoever they were and wherever they stayed.
  const raft = (travelers: number) => [{ id: 3, title: 'x', destination: 'x', travelers, date: DATE, price: 0 }]
  const priced = (zone: 'negril' | 'montego_bay' | 'ocho_rios', travelers: number) =>
    priceTourCart([{ id: 3, travelers, date: DATE }], {}, { zone }).total
  const at = (pickup: string, extra: Record<string, unknown> = {}) => ({ ...customer, pickup, ...extra })

  it('charges every guest their own area’s rate: three from Negril is $538, and Collin is owed $450', async () => {
    expect(priced('negril', 3)).toBe(538)
    const res = await post({ amount: 538, items: raft(3), customer: at('Sandals Negril Beach Resort'), waiverAccepted: true })
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(intentOf(data.bookingId).amount).toBe(53800)
    const row = bookingRow(data.bookingId)
    expect(Number(row.subtotal)).toBe(450)
    expect(Number(row.total_paid)).toBe(538)
    expect(Number(row.subtotal) + Number(row.booking_fee)).toBe(538)
  })

  it('a couple from Montego Bay pays $216, from Ocho Rios $240', async () => {
    expect([priced('montego_bay', 2), priced('ocho_rios', 2)]).toEqual([216, 240])
    const mobay = await post({ amount: 216, items: raft(2), customer: at('Sandals Royal Caribbean, Montego Bay'), waiverAccepted: true })
    expect(mobay.status).toBe(200)
    expect(intentOf((await mobay.json()).bookingId).amount).toBe(21600)
    const ocho = await post({ amount: 240, items: raft(2), customer: at('Moon Palace Jamaica, Ocho Rios', { email: 'second@example.com' }), waiverAccepted: true })
    expect(ocho.status).toBe(200)
    expect(intentOf((await ocho.json()).bookingId).amount).toBe(24000)
  })

  it('refuses the old price: $128 for a party of three is a mismatch, and nothing is created', async () => {
    const res = await post({ amount: 128, items: raft(3), customer: at('Sandals Royal Caribbean, Montego Bay'), waiverAccepted: true })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/mismatch/i)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('never lets a cheaper area be claimed for a hotel it knows: Montego Bay’s price from a Negril hotel is refused', async () => {
    const res = await post({ amount: priced('montego_bay', 2), items: raft(2), customer: at('Sandals Negril Beach Resort', { pickupArea: 'montego_bay' }), waiverAccepted: true })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/mismatch/i)
    expect(db.intents.size).toBe(0)
  })

  it('refuses a typed place with no area and a pickup outside every area, before any row or intent exists', async () => {
    const noArea = await post({ amount: priced('ocho_rios', 2), items: raft(2), customer: at('Seaview Villa'), waiverAccepted: true })
    expect(noArea.status).toBe(400)
    expect((await noArea.json()).error).toMatch(/priced by where you are staying/)
    const outside = await post({ amount: priced('ocho_rios', 2), items: raft(2), customer: at('Spanish Court Hotel, Kingston'), waiverAccepted: true })
    expect(outside.status).toBe(400)
    expect((await outside.json()).error).toMatch(/is booked online only for pickups from Negril to Ocho Rios\. For a pickup there, write to contact@mapltours\.com and we will send you a price, or remove it from your trip\.$/)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })
})

describe('POST /api/checkout: the Rasta ATV Safari, the jet ski and parasailing, per person (Nov 14 2026)', () => {
  // Tours 5, 10 and 11. Until now each was sold at its "1 to 3" rate for the
  // party: a couple paid $192, $166 and $153 against the $300, $260 and $240
  // Collin is owed. Collin, Nov 14 2026: "Yes each individual pays $150 per
  // person", the same from every pickup area.
  const one = (id: number, travelers: number) => [{ id, title: 'x', destination: 'x', travelers, date: DATE, price: 0 }]
  const at = (pickup: string, extra: Record<string, unknown> = {}) => ({ ...customer, pickup, ...extra })

  it.each([
    // Guest prices since Nov 24 2026 (tour-price-rule.spec.ts); what Collin is owed is unchanged.
    [5, 1, 180, 150],
    [5, 2, 359, 300],
    [5, 4, 717, 600],
    [5, 5, 837, 700],
    [10, 2, 311, 260],
    [10, 4, 622, 520],
    [10, 5, 598, 500],
    [11, 2, 287, 240],
    [11, 4, 574, 480],
    [11, 5, 538, 450],
  ])('tour %i for %i guests is charged $%i, of which Collin is owed $%i', async (id, travelers, total, owed) => {
    expect(priceTourCart([{ id, travelers, date: DATE }], {}, {}).total).toBe(total)
    const res = await post({ amount: total, items: one(id, travelers), customer: at('Sandals Royal Caribbean, Montego Bay'), waiverAccepted: true })
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(intentOf(data.bookingId).amount).toBe(total * 100)
    const row = bookingRow(data.bookingId)
    expect(Number(row.subtotal)).toBe(owed)
    expect(Number(row.total_paid)).toBe(total)
    expect(Number(row.subtotal) + Number(row.booking_fee)).toBe(total)
  })

  it.each([
    [5, 192],
    [10, 166],
    [11, 153],
  ])('tour %i: the old price for a couple, $%i for the party, is a mismatch and nothing is created', async (id, old) => {
    const res = await post({ amount: old, items: one(id, 2), customer: at('Sandals Royal Caribbean, Montego Bay'), waiverAccepted: true })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/mismatch/i)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('is one price per guest wherever the pickup is: none of the three is priced by area', async () => {
    const negril = await post({ amount: 359, items: one(5, 2), customer: at('Sandals Negril Beach Resort'), waiverAccepted: true })
    expect(negril.status).toBe(200)
    expect(intentOf((await negril.json()).bookingId).amount).toBe(35900)
    const kingston = await post({ amount: 287, items: one(11, 2), customer: at('Spanish Court Hotel, Kingston', { email: 'second@example.com' }), waiverAccepted: true })
    expect(kingston.status).toBe(200)
    expect(intentOf((await kingston.json()).bookingId).amount).toBe(28700)
  })
})

describe('POST /api/checkout: a paused tour (lib/tour-pause) is refused before anything is made', () => {
  // Collin, Nov 15 2026, asked for the Rasta ATV Safari (5) to be paused
  // while he confirms its price. A cart still holding it (saved in a browser
  // before the pause, or a hand-made request) gets a sentence and nothing
  // else: no pending row, no PaymentIntent.
  const one = (id: number, travelers: number) => [{ id, title: 'x', destination: 'x', travelers, date: DATE, price: 0 }]
  beforeEach(() => { pause.ids = new Set([5]) })
  afterEach(() => { pause.ids = new Set() })

  it('alone, at its own price: 400, the reason, nothing created', async () => {
    const res = await post({ amount: 359, items: one(5, 2), customer: { ...customer, pickup: 'Sandals Royal Caribbean, Montego Bay' }, waiverAccepted: true })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Rasta Cultural ATV Safari is not taking bookings right now. Remove it from your trip to book the rest, or write to contact@mapltours.com.')
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })

  it('beside a tour on sale: the whole cart is refused until it is removed, then the rest books', async () => {
    const mixed = [...one(10, 2), ...one(5, 2)]
    const refused = await post({ amount: 311 + 359, items: mixed, customer: { ...customer, pickup: 'Sandals Royal Caribbean, Montego Bay' }, waiverAccepted: true })
    expect(refused.status).toBe(400)
    expect((await refused.json()).error).toMatch(/^Rasta Cultural ATV Safari is not taking bookings right now\./)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
    const rest = await post({ amount: 311, items: one(10, 2), customer: { ...customer, pickup: 'Sandals Royal Caribbean, Montego Bay' }, waiverAccepted: true })
    expect(rest.status).toBe(200)
    expect(intentOf((await rest.json()).bookingId).amount).toBe(31100)
  })

  it('the quiet save (no waiver field) is refused the same way', async () => {
    const res = await post({ amount: 359, items: one(5, 2), customer: { ...customer, pickup: 'Sandals Royal Caribbean, Montego Bay' } })
    expect(res.status).toBe(400)
    expect(db.tables.bookings ?? []).toHaveLength(0)
    expect(db.intents.size).toBe(0)
  })
})
