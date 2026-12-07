import { describe, test, expect } from 'vitest'
import { DEFAULT_LIMITS, type PlanInput } from '@/lib/payouts/plan'
import { BALANCE_LOOKAHEAD_DAYS, balanceCounts, checkBalance, checkUpcomingBalance, upcomingPayouts, usdBalance, type UpcomingPayouts } from '@/lib/payouts/balance'
import { balanceMessage } from '@/lib/payouts/notify'
import { parseBalances, WiseApiError } from '@/lib/wise/client'
import { fakeWise, memStore, ride } from './payouts-fakes'
import type { PayoutRunConfig } from '@/lib/payouts/run'

/**
 * The low-balance warning (owner, Dec 7 2026): after each run, what the runs from today through the next three days
 * will send, against the Wise US-dollar balance. It reads and tells; it never sends money, and a dry run never asks
 * Wise.
 */

// 09:30 in Jamaica on Tuesday Nov 17 2026, as the daily run starts.
const TUE_17 = Date.parse('2026-11-17T14:30:00Z')
const at = (day: string) => `${day}T14:30:00+00:00`
// Production pays each part on the bank day before its trip (PAYOUT_TRANSIT_BUSINESS_DAYS=0).
const LIMITS = { ...DEFAULT_LIMITS, transitBusinessDays: 0 }
const oneWay = (day: string, subtotal: number, more: Parameters<typeof ride>[0] = {}) =>
  ride({ trip: 'one_way', arrival: at(day), departure: null, subtotal, ...more })

function input(over: Partial<PlanInput> & Pick<PlanInput, 'bookings'>): PlanInput {
  return {
    ledger: new Set(),
    recipients: { Collin: 900001 },
    tourPayee: 'Collin',
    defaultPayee: 'Collin',
    holds: new Map(),
    fromDay: '2026-11-01',
    nowMs: TUE_17,
    limits: LIMITS,
    ...over,
  }
}

const config: PayoutRunConfig = {
  profileId: 154050700,
  balanceId: 181053068,
  recipients: { Collin: 900001 },
  tourPayee: 'Collin',
  defaultPayee: 'Collin',
  fromDay: '2026-11-01',
  limits: LIMITS,
}

describe('what the next runs will send', () => {
  test('today through three days ahead, by send day; owed from before today counts today; beyond the window waits', () => {
    expect(BALANCE_LOOKAHEAD_DAYS).toBe(3)
    const up = upcomingPayouts(input({
      bookings: [
        oneWay('2026-11-17', 10, { driver: 'Karlando Eccleston' }), // trip today: was due Mon Nov 16, still unpaid
        oneWay('2026-11-18', 20), // sent today (the bank day before)
        oneWay('2026-11-19', 30, { driver: 'Margret Daye' }), // sent Wed
        oneWay('2026-11-20', 40), // sent Thu
        oneWay('2026-11-21', 50), // Saturday trip: sent Friday
        oneWay('2026-11-22', 60), // Sunday trip: sent Friday too
        oneWay('2026-11-24', 70), // sent Mon Nov 23: past the window
      ],
    }))
    expect(up.today).toBe('2026-11-17')
    expect(up.throughDay).toBe('2026-11-20')
    expect(up.days.map((d) => [d.day, d.usd])).toEqual([
      ['2026-11-17', 30],
      ['2026-11-18', 30],
      ['2026-11-19', 40],
      ['2026-11-20', 110],
    ])
    expect(up.totalUsd).toBe(210)
    expect(up.days[0].lines.map((l) => l.name).sort()).toEqual(['Collin', 'Karlando Eccleston'])
  })

  test('nothing already paid, stamped, claimed, refunded or before PAYOUT_FROM', () => {
    const claimed = oneWay('2026-11-18', 20)
    const up = upcomingPayouts(input({
      bookings: [
        claimed,
        oneWay('2026-11-18', 25, { dispatch: { paid_first: '2026-11-16T14:00:00Z' } }),
        oneWay('2026-11-19', 30, { refund_state: 'requested' }),
        oneWay('2026-11-19', 35, { status: 'pending' }),
        oneWay('2026-11-20', 40),
      ],
      ledger: new Set([`${claimed.id}:first`]),
    }))
    expect(up.days.map((d) => [d.day, d.usd])).toEqual([['2026-11-19', 40]])
    expect(upcomingPayouts(input({ bookings: [oneWay('2026-11-20', 40)], fromDay: '2026-11-21' })).totalUsd).toBe(0)
    expect(upcomingPayouts(input({ bookings: [oneWay('2026-11-20', 40)], fromDay: null })).totalUsd).toBe(0)
  })

  test('holds and limits change who is paid when, never what is owed: every line counts', () => {
    const up = upcomingPayouts(input({
      bookings: [oneWay('2026-11-18', 2500), oneWay('2026-11-19', 2500)],
      holds: new Map([[900001, 'an earlier payout needs a look in Wise']]),
    }))
    expect(up.totalUsd).toBe(5000)
  })
})

describe('against the balance', () => {
  const up: UpcomingPayouts = {
    today: '2026-11-17',
    throughDay: '2026-11-20',
    totalUsd: 120,
    days: [
      { day: '2026-11-17', usd: 50, lines: [] },
      { day: '2026-11-18', usd: 30, lines: [] },
      { day: '2026-11-19', usd: 40, lines: [] },
    ],
  }

  test('short: how much more, and the first day it cannot cover', () => {
    expect(checkBalance(up, 100)).toMatchObject({ balanceUsd: 100, neededUsd: 120, shortUsd: 20, shortFrom: '2026-11-19', error: null })
    expect(checkBalance(up, 40)).toMatchObject({ shortUsd: 80, shortFrom: '2026-11-17' })
  })

  test('equal is covered; more is covered', () => {
    expect(checkBalance(up, 120)).toMatchObject({ shortUsd: 0, shortFrom: null })
    expect(checkBalance(up, 1000)).toMatchObject({ shortUsd: 0, shortFrom: null })
  })

  test('in whole cents, with Wise\'s fee when it charges one', () => {
    const odd: UpcomingPayouts = { ...up, totalUsd: 0.3, days: [{ day: '2026-11-17', usd: 0.1, lines: [] }, { day: '2026-11-18', usd: 0.2, lines: [] }] }
    expect(checkBalance(odd, 0.3)).toMatchObject({ neededUsd: 0.3, shortUsd: 0 })
    // 0.30%: US$50.00 takes US$50.15 from the balance, US$30.00 takes US$30.09, US$40.00 takes US$40.12.
    expect(checkBalance(up, 120, null, 0.003)).toMatchObject({ neededUsd: 120.36, shortUsd: 0.36, shortFrom: '2026-11-19' })
  })

  test('no balance read: nothing short is claimed, and the reason is kept', () => {
    expect(checkBalance(up, null)).toMatchObject({ balanceUsd: null, neededUsd: 120, shortUsd: 0, shortFrom: null, error: null })
    expect(checkBalance(up, null, 'GET /2026Q4/profiles/:id/balances: timed out')).toMatchObject({ error: 'GET /2026Q4/profiles/:id/balances: timed out' })
  })

  test('the payout balance: WISE_BALANCE_ID when set, else the US-dollar one; never another currency', async () => {
    const wise = fakeWise()
    wise.balance = 68.17
    expect(await usdBalance(wise, 154050700, 181053068)).toBe(68.17)
    expect(await usdBalance(wise, 154050700, null)).toBe(68.17)
    await expect(usdBalance(wise, 154050700, 180698449)).rejects.toThrow('WISE_BALANCE_ID is not a US-dollar balance')
    await expect(usdBalance(wise, 154050700, 1)).rejects.toThrow("WISE_BALANCE_ID is not one of the profile's balances")
  })
})

describe('the check after a run', () => {
  const bookings = () => [oneWay('2026-11-18', 81, { driver: 'Karlando Eccleston' }), oneWay('2026-11-19', 54, { driver: 'Margret Daye' })]

  test('short in a live run: the inbox is told once; Wise is only asked for the balance', async () => {
    const wise = fakeWise()
    wise.balance = 68.17
    const told: unknown[] = []
    const check = await checkUpcomingBalance({ store: memStore(bookings(), TUE_17), config, nowMs: TUE_17, wise, notify: async (c) => { told.push(c) } })
    expect(check).toMatchObject({ balanceUsd: 68.17, neededUsd: 135, shortUsd: 66.83, shortFrom: '2026-11-17' })
    expect(told).toHaveLength(1)
    expect(wise.balanceReads).toBe(1)
    expect(wise.calls).toEqual([]) // no quote, transfer or funding: nothing that moves money
  })

  test('a payment already claimed or in flight (in the ledger, not yet stamped) is not counted twice', async () => {
    const [karlando, margret] = bookings()
    const store = memStore([karlando, margret], TUE_17)
    // A payout claimed for Karlando's ride: its money is already on its way out of the balance.
    store.ledger.push({ payout_id: 'p1', booking_id: karlando.id, part: 'first', amount_usd: 81, active: true } as (typeof store.ledger)[number])
    const wise = fakeWise()
    wise.balance = 54
    const told: unknown[] = []
    const check = await checkUpcomingBalance({ store, config, nowMs: TUE_17, wise, notify: async (c) => { told.push(c) } })
    expect(check).toMatchObject({ neededUsd: 54, shortUsd: 0 })
    expect(told).toEqual([])
  })

  test('covered: nobody is told', async () => {
    const wise = fakeWise()
    wise.balance = 135
    const told: unknown[] = []
    const check = await checkUpcomingBalance({ store: memStore(bookings(), TUE_17), config, nowMs: TUE_17, wise, notify: async (c) => { told.push(c) } })
    expect(check).toMatchObject({ balanceUsd: 135, shortUsd: 0 })
    expect(told).toEqual([])
  })

  test('a dry run never asks Wise and tells nobody, but still says what is due', async () => {
    const told: unknown[] = []
    const check = await checkUpcomingBalance({ store: memStore(bookings(), TUE_17), config, nowMs: TUE_17, wise: null, notify: async (c) => { told.push(c) } })
    expect(check).toMatchObject({ balanceUsd: null, neededUsd: 135, shortUsd: 0 })
    expect(told).toEqual([])
  })

  test('nothing due: Wise is not asked', async () => {
    const wise = fakeWise()
    const check = await checkUpcomingBalance({ store: memStore([oneWay('2026-12-15', 81)], TUE_17), config, nowMs: TUE_17, wise })
    expect(check.totalUsd).toBe(0)
    expect(wise.balanceReads).toBe(0)
  })

  test('the balance cannot be read with money due: the inbox is told that, and nothing claims a shortfall', async () => {
    const wise = fakeWise()
    wise.getBalances = async () => { throw new WiseApiError('GET /2026Q4/profiles/:id/balances: timed out', 0, null, true) }
    const told: { error: string | null }[] = []
    const check = await checkUpcomingBalance({ store: memStore(bookings(), TUE_17), config, nowMs: TUE_17, wise, notify: async (c) => { told.push(c) } })
    expect(check).toMatchObject({ balanceUsd: null, shortUsd: 0, error: 'GET /2026Q4/profiles/:id/balances: timed out' })
    expect(told.map((c) => c.error)).toEqual(['GET /2026Q4/profiles/:id/balances: timed out'])
  })

  test('a failing mailer never breaks the check', async () => {
    const wise = fakeWise()
    wise.balance = 1
    const check = await checkUpcomingBalance({ store: memStore(bookings(), TUE_17), config, nowMs: TUE_17, wise, notify: async () => { throw new Error('mail down') } })
    expect(check.shortUsd).toBe(134)
  })

  test('the answer in numbers: no names, no bookings', () => {
    const c = checkBalance({ today: '2026-11-17', throughDay: '2026-11-20', totalUsd: 135, days: [{ day: '2026-11-17', usd: 135, lines: [] }] }, 68.17)
    expect(balanceCounts(c)).toEqual({ balance_usd: 68.17, upcoming_usd: 135, short_usd: 66.83, short_from: '2026-11-17', through_day: '2026-11-20' })
  })
})

describe('the email', () => {
  test('short from a later day: how much, by when, and what is due', () => {
    const up = upcomingPayouts(input({ bookings: [oneWay('2026-11-19', 81, { driver: 'Karlando Eccleston' }), oneWay('2026-11-20', 54, { driver: 'Margret Daye' })] }))
    const m = balanceMessage(checkBalance(up, 100))
    expect(m.subject).toBe('Top up Wise: US$35.00 more needed by Thu, Nov 19')
    expect(m.title).toBe(m.subject)
    expect(m.body).toBe('After this run the Wise US-dollar balance is US$100.00. The payouts due from today through Fri, Nov 20 come to US$135.00, so US$35.00 more is needed. The first payment it does not cover goes on the 09:30 run on Thu, Nov 19, so add the money before then.')
    expect(m.lines).toEqual([
      'Wed, Nov 18: US$81.00',
      expect.stringMatching(/^ {4}MAPL-\S+ arrival \(Karlando Eccleston\), trip Thu, Nov 19: US\$81\.00$/),
      'Thu, Nov 19: US$54.00',
      expect.stringMatching(/^ {4}MAPL-\S+ arrival \(Margret Daye\), trip Fri, Nov 20: US\$54\.00$/),
    ])
  })

  test('short today, and the balance not read', () => {
    const up = upcomingPayouts(input({ bookings: [oneWay('2026-11-18', 135)] }))
    const today = balanceMessage(checkBalance(up, 68.17))
    expect(today.subject).toBe('Top up Wise: US$66.83 more needed today')
    expect(today.body).toContain('A payment due today is not covered.')
    expect(today.lines[0]).toBe('Today: US$135.00')
    const unread = balanceMessage(checkBalance(up, null, 'GET /2026Q4/profiles/:id/balances: timed out'))
    expect(unread.subject).toBe('Could not check the Wise balance for the next payouts')
    expect(unread.body).toBe('The payout run could not read the Wise US-dollar balance (GET /2026Q4/profiles/:id/balances: timed out). The payouts due from today through Fri, Nov 20 come to US$135.00. Check that the balance covers them before the 09:30 run.')
  })

  test('house rules: no em dashes, nothing undefined, no guest details', () => {
    const up = upcomingPayouts(input({ bookings: [oneWay('2026-11-18', 135)] }))
    for (const m of [balanceMessage(checkBalance(up, 1)), balanceMessage(checkBalance(up, null, 'no answer'))]) {
      const all = [m.subject, m.body, ...m.lines].join('\n')
      expect(all).not.toMatch(/—|undefined|null|NaN/)
      expect(all).not.toMatch(/@|first_name|phone/)
    }
  })
})

describe("Wise's balances, as its API lists them", () => {
  test('id, currency and the amount available; anything malformed is left out', () => {
    expect(parseBalances([
      { id: 181053068, currency: 'USD', type: 'STANDARD', amount: { value: 68.17, currency: 'USD' }, reservedAmount: { value: 0, currency: 'USD' } },
      { id: 180698449, currency: 'CAD', amount: { value: '0.00', currency: 'CAD' } },
      { id: 'x', currency: 'EUR', amount: { value: 1 } },
      { id: 5, currency: 'GBP' },
      null,
    ])).toEqual([
      { id: 181053068, currency: 'USD', amount: 68.17 },
      { id: 180698449, currency: 'CAD', amount: 0 },
    ])
    expect(parseBalances({ error: 'x' })).toEqual([])
  })
})
