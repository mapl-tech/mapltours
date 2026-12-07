/**
 * Payouts by Wise: will the US-dollar balance cover what the next runs pay?
 *
 * Owner, Dec 7 2026, after the 09:30 run could not pay US$135 for two rides that morning for want of money in Wise:
 * "There can never be any mistakes with this", then, of the safeguards offered, "Low-balance warning", and "There
 * can be no mistake to the booking flow, money flow or webhooks".
 *
 * So this only reads and tells. The route calls it AFTER the run has finished (its payments, stamps and emails), so
 * it can never change, delay or block what a run pays, and nothing it does is fatal to the run's answer. It asks
 * the planner itself what the runs from today through BALANCE_LOOKAHEAD_DAYS days ahead will send: every part
 * whose send day has come by then and is not yet paid, stamped or claimed (a payment still owed from today or before
 * counts today). A live run then reads the balance; when the balance cannot cover that, the operations inbox is
 * told how much to add and before which run. A dry run never calls Wise and tells nobody.
 */

import { jamaicaDay } from './business-days'
import { planPayouts, type PayoutLine, type PlanInput } from './plan'
import type { PayoutRunConfig, PayoutStore } from './run'
import type { WiseBalanceApi } from '@/lib/wise/client'
import { WISE_FEE_RATE } from '@/lib/payout-fees'

/** How far ahead the warning looks, in days after today's run (owner's choice, Dec 7 2026: "the next 3 days"). */
export const BALANCE_LOOKAHEAD_DAYS = 3

const DAY_MS = 86_400_000
const cents = (usd: number) => Math.round(usd * 100)

export interface UpcomingDay {
  /** The send day, 'YYYY-MM-DD' (Jamaica); anything owed from before today counts on today. */
  day: string
  usd: number
  lines: PayoutLine[]
}

export interface UpcomingPayouts {
  /** The Jamaica day of the run. */
  today: string
  /** The last send day counted. */
  throughDay: string
  totalUsd: number
  days: UpcomingDay[]
}

/** What the runs from today through `lookaheadDays` days ahead will send, by send day, as the planner decides it. */
export function upcomingPayouts(input: PlanInput, lookaheadDays = BALANCE_LOOKAHEAD_DAYS): UpcomingPayouts {
  const today = jamaicaDay(input.nowMs)
  // Holds and limits change who is paid when, never what is owed, so the forecast counts every line.
  const ahead = planPayouts({ ...input, holds: new Map(), nowMs: input.nowMs + lookaheadDays * DAY_MS })
  const byDay = new Map<string, PayoutLine[]>()
  for (const payee of ahead.payees) {
    for (const line of payee.lines) {
      const day = line.sendDay < today ? today : line.sendDay
      byDay.set(day, [...(byDay.get(day) ?? []), line])
    }
  }
  const days = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, lines]) => ({ day, usd: lines.reduce((s, l) => s + cents(l.amountUsd), 0) / 100, lines }))
  return { today, throughDay: ahead.payDay, totalUsd: days.reduce((s, d) => s + cents(d.usd), 0) / 100, days }
}

export interface BalanceCheck extends UpcomingPayouts {
  /** The balance after the run; null when it was not read (a dry run, nothing due, or Wise did not answer). */
  balanceUsd: number | null
  /** What those payouts take from the balance, Wise's fee included (WISE_FEE_RATE; nothing to Collin's own account). */
  neededUsd: number
  /** How much more the balance needs; 0 when it covers everything. */
  shortUsd: number
  /** The first send day the balance cannot cover, or null. */
  shortFrom: string | null
  /** Why the balance could not be read, when Wise was asked and did not answer with it. */
  error: string | null
}

/** The forecast against a balance, in whole cents. Equal is covered. */
export function checkBalance(
  up: UpcomingPayouts,
  balanceUsd: number | null,
  error: string | null = null,
  feeRate = WISE_FEE_RATE,
): BalanceCheck {
  // Each day's amount plus Wise's fee on it, rounded up to the cent (a float's last digit never adds a cent).
  const take = (usd: number) => { const c = cents(usd); return c + Math.max(0, Math.ceil(c * feeRate - 1e-9)) }
  const neededC = up.days.reduce((s, d) => s + take(d.usd), 0)
  if (balanceUsd == null || !Number.isFinite(balanceUsd)) {
    return { ...up, balanceUsd: null, neededUsd: neededC / 100, shortUsd: 0, shortFrom: null, error }
  }
  const haveC = cents(balanceUsd)
  let runningC = 0
  let shortFrom: string | null = null
  for (const d of up.days) {
    runningC += take(d.usd)
    if (shortFrom === null && runningC > haveC) shortFrom = d.day
  }
  return { ...up, balanceUsd: haveC / 100, neededUsd: neededC / 100, shortUsd: Math.max(0, neededC - haveC) / 100, shortFrom, error: null }
}

/** The US-dollar balance payouts come from: WISE_BALANCE_ID when set, else the profile's US-dollar balance. */
export async function usdBalance(wise: WiseBalanceApi, profileId: number, balanceId: number | null): Promise<number> {
  const all = await wise.getBalances(profileId)
  const b = balanceId ? all.find((x) => x.id === balanceId) : all.find((x) => x.currency === 'USD')
  if (!b) throw new Error(balanceId ? 'WISE_BALANCE_ID is not one of the profile\'s balances' : 'the profile has no US-dollar balance')
  if (b.currency !== 'USD') throw new Error('WISE_BALANCE_ID is not a US-dollar balance')
  return b.amount
}

export interface BalanceCheckDeps {
  store: Pick<PayoutStore, 'loadBookings' | 'activeItemKeys'>
  config: PayoutRunConfig
  nowMs: number
  /** Reads the balance in a live run; null in a dry run, which never calls Wise. */
  wise: WiseBalanceApi | null
  /** Tells the operations inbox; called only when the balance falls short, or cannot be read with money due. */
  notify?: (check: BalanceCheck) => Promise<void>
}

/**
 * Reads the bookings and the ledger as the run left them, forecasts, and in a live run reads the balance and tells
 * the operations inbox when it falls short. Never writes and never sends money; a notify failure is swallowed (the
 * check's answer still says what it found).
 */
export async function checkUpcomingBalance(deps: BalanceCheckDeps): Promise<BalanceCheck> {
  const { store, config, nowMs } = deps
  const [bookings, ledger] = await Promise.all([store.loadBookings(), store.activeItemKeys()])
  const up = upcomingPayouts({
    bookings,
    ledger,
    recipients: config.recipients,
    tourPayee: config.tourPayee,
    defaultPayee: config.defaultPayee ?? null,
    holds: new Map(),
    fromDay: config.fromDay,
    nowMs,
    limits: config.limits,
  })
  if (!deps.wise || up.totalUsd <= 0) return checkBalance(up, null)
  let check: BalanceCheck
  try {
    check = checkBalance(up, await usdBalance(deps.wise, config.profileId, config.balanceId))
  } catch (err) {
    check = checkBalance(up, null, err instanceof Error ? err.message : 'the balance could not be read')
  }
  if (deps.notify && (check.shortUsd > 0 || check.error)) {
    try { await deps.notify(check) } catch { /* the answer still carries the check */ }
  }
  return check
}

/** The check in numbers and days, for the route's answer and the log: no names, no bookings. */
export function balanceCounts(c: BalanceCheck) {
  return {
    balance_usd: c.balanceUsd,
    upcoming_usd: c.neededUsd,
    short_usd: c.shortUsd,
    short_from: c.shortFrom,
    through_day: c.throughDay,
    ...(c.error ? { error: c.error } : {}),
  }
}
