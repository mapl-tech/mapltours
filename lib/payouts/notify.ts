/**
 * Payouts by Wise: what the operations inbox is told.
 *
 * After a live run with something for a person to look at (a payment that
 * did not go, a hold, a refund holding a trip, an earlier payout, a trip
 * already ticked, a stamp or payment email that failed; a clean payment is
 * told by its own payment email, which copies this inbox), and after any
 * webhook that says money came back. Booking references and payee names
 * only: never a guest's name, contact or flight, and never a bank detail.
 * Sent with the generic OpsAlert template to OPERATIONS_EMAIL.
 */

import { createElement } from 'react'
import OpsAlert from '@/emails/OpsAlert'
import { sendEmail } from '@/lib/email/send'
import { dayLabel } from './plan'
import { arrivesAfter, type PayeeReport, type PayoutReport, type ReportLine } from './run'
import type { BalanceCheck } from './balance'

export interface OpsMessage {
  subject: string
  title: string
  body: string
  lines: string[]
}

const usd = (n: number) => `US$${n.toFixed(2)}`

function payeeLine(d: PayeeReport): string {
  const trips = `${d.lines.length} trip${d.lines.length === 1 ? '' : 's'}`
  switch (d.outcome) {
    case 'funded':
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}, PAID (Wise fee ${usd(d.feeUsd ?? 0)}, transfer ${d.transferId})${d.landsDay ? `, in the account by ${dayLabel(d.landsDay)}` : ''}${d.detail ? `. ${d.detail}` : ''}`
    case 'failed':
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}, NOT PAID: ${d.detail ?? 'refused'}. It will be tried again on the next daily run.`
    case 'needs_review':
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}, NEEDS A LOOK: ${d.detail ?? 'outcome unknown'}`
    case 'held':
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}, HELD: ${d.detail ?? ''}`
    case 'no_recipient':
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}, NOT PAID: ${d.detail ?? 'no Wise recipient is set'}`
    case 'deferred':
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}, waiting for the next daily run`
    case 'taken':
      return `${d.payee}: skipped, another run already holds these trips`
    default:
      return `${d.payee}: ${usd(d.amountUsd)} for ${trips}`
  }
}

export function payoutSummary(r: PayoutReport): OpsMessage {
  const paid = r.payees.filter((d) => d.outcome === 'funded')
  const paidTotal = paid.reduce((s, d) => s + d.amountUsd, 0)
  const problems = r.payees.filter((d) => ['failed', 'needs_review', 'held', 'no_recipient'].includes(d.outcome))
  const day = r.payDay ? dayLabel(r.payDay) : ''

  const late = paid.filter((d) => arrivesAfter(d).length > 0)

  const lines: string[] = []
  for (const d of r.payees) {
    lines.push(payeeLine(d))
    const after = new Set<ReportLine>(d.outcome === 'funded' ? arrivesAfter(d) : [])
    for (const l of d.lines) {
      // When names share one account, each trip says whose it was.
      const who = d.payee.includes(' and ') ? ` (${l.name})` : ''
      lines.push(`    ${l.ref} ${l.label}${who}, ${dayLabel(l.serviceDay)}: ${usd(l.amountUsd)}${after.has(l) ? ', in the account AFTER this trip' : ''}`)
    }
  }
  for (const e of r.earlier) lines.push(`Earlier payout to ${e.payee} (${e.payoutId.slice(0, 8)}): now ${e.outcome}${e.detail ? `. ${e.detail}` : ''}`)
  for (const h of r.holds) lines.push(`Held: ${h.payee}, payout ${h.payoutId.slice(0, 8)} is ${h.status}${h.detail ? `: ${h.detail}` : ''}. Resolve it before this account is paid again.`)
  if (r.refundHeld.length) lines.push(`Not paid while a refund is requested or approved: ${r.refundHeld.join(', ')}`)

  const somethingWrong =
    problems.length > 0 ||
    r.holds.length > 0 ||
    r.earlier.some((e) => e.outcome === 'needs_review') ||
    r.payees.some((d) => d.alreadyStamped.length > 0 || (d.outcome === 'funded' && !!d.detail))
  const attention = somethingWrong || late.length > 0
  const title = attention
    ? `Payouts on ${day} need a look`
    : `Payouts on ${day}: ${usd(paidTotal)} sent`
  const timing = late.length
    ? '. Some of it is in the account only after the trip it pays for (marked AFTER below), so tell the driver when to expect it.'
    : ', ahead of the trips below.'
  const body = paid.length
    ? `${usd(paidTotal)} went to ${paid.length} account${paid.length === 1 ? '' : 's'} from the Wise US-dollar balance${timing}${somethingWrong ? ' Some payments did not go; the lines below say why.' : ''}`
    : attention
      ? 'Nothing was paid in this run. The lines below say why.'
      : 'Nothing was owed in this run.'
  return { subject: title, title, body, lines: lines.slice(0, 80) }
}

/** The operations inbox, as OPERATIONS_EMAIL lists it (contact@mapltours.com when unset). */
export function opsRecipients(env: Record<string, string | undefined> = process.env): string[] {
  return (env.OPERATIONS_EMAIL ?? 'contact@mapltours.com').split(',').map((e) => e.trim()).filter((e) => e.includes('@'))
}

export async function sendOpsMessage(m: OpsMessage, dedupe: string): Promise<boolean> {
  const to = opsRecipients()
  if (!to.length) return false
  const res = await sendEmail({
    to,
    subject: m.subject,
    react: createElement(OpsAlert, { title: m.title, body: m.body, lines: m.lines }),
    tags: [{ name: 'type', value: 'driver_payouts' }],
    dedupe,
    timeoutMs: 3500,
  })
  return !!res?.ok
}

export async function notifyPayoutRun(r: PayoutReport, nowMs: number): Promise<void> {
  await sendOpsMessage(payoutSummary(r), `driver-payouts/${r.payDay || new Date(nowMs).toISOString().slice(0, 10)}`)
}

/**
 * The low-balance warning (lib/payouts/balance): how much to add to the Wise US-dollar balance, and before which
 * run, so no payment is missed for want of money; or, when the balance could not be read, what is due. The lines
 * list what is due by send day, with booking references and driver names only.
 */
export function balanceMessage(c: BalanceCheck): OpsMessage {
  const lines: string[] = []
  for (const d of c.days) {
    lines.push(`${d.day === c.today ? 'Today' : dayLabel(d.day)}: ${usd(d.usd)}`)
    for (const l of d.lines) lines.push(`    ${l.ref} ${l.label} (${l.name}), trip ${dayLabel(l.serviceDay)}: ${usd(l.amountUsd)}`)
  }
  const through = dayLabel(c.throughDay)
  if (c.error || c.balanceUsd == null) {
    const title = 'Could not check the Wise balance for the next payouts'
    const body = `The payout run could not read the Wise US-dollar balance (${c.error ?? 'no answer'}). The payouts due from today through ${through} come to ${usd(c.neededUsd)}. Check that the balance covers them before the 09:30 run.`
    return { subject: title, title, body, lines: lines.slice(0, 80) }
  }
  const today = c.shortFrom === c.today
  const title = today ? `Top up Wise: ${usd(c.shortUsd)} more needed today` : `Top up Wise: ${usd(c.shortUsd)} more needed by ${dayLabel(c.shortFrom ?? c.throughDay)}`
  const when = today
    ? 'A payment due today is not covered. Once the money is in, it goes on the next daily run at 09:30, or the run can be started sooner.'
    : `The first payment it does not cover goes on the 09:30 run on ${dayLabel(c.shortFrom ?? c.throughDay)}, so add the money before then.`
  const body = `After this run the Wise US-dollar balance is ${usd(c.balanceUsd)}. The payouts due from today through ${through} come to ${usd(c.neededUsd)}, so ${usd(c.shortUsd)} more is needed. ${when}`
  return { subject: title, title, body, lines: lines.slice(0, 80) }
}

/** Once a day for the same message (the Resend key holds the day and a fingerprint of the content). */
export async function notifyBalance(c: BalanceCheck): Promise<void> {
  await sendOpsMessage(balanceMessage(c), `payout-balance/${c.today}`)
}
