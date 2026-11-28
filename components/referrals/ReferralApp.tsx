'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ReferrerView, CodeView, EarningView, PayoutView } from '@/lib/referrals/ledger'
import type { TermsSection } from '@/lib/referrals/terms'
import type { PayoutAccountInput } from '@/lib/referrals/payout-account'
import { codeProblem, codeProblemMessage, dayText, normalizeReferralCode, shortDay, usd, percentText, LABEL_MAX_LENGTH, REAUTH_MAX_AGE_MINUTES } from '@/lib/referrals/rules'
import { earningGroup, setupState, shareMessage, SETUP_STEPS, type ReferralExample } from '@/lib/referrals/share'
import { createClient } from '@/lib/supabase/client'
import PayoutAccountForm, { emptyPayoutValues, type PayoutValues, type SaveOutcome } from './PayoutAccountForm'

/**
 * The referral page (/referrals): first the terms (one short step, with what
 * one booking earns shown before anything is asked), then the page a referrer
 * comes back to. Until set-up is done, its next step sits at the top in one
 * card: the first code, then the Wise account. After that: the next payout,
 * the codes (each a ticket to copy or share), the bookings made with them
 * grouped by where the money is, the payouts, the Wise account, and how it
 * all works. Every figure comes from the server's view (lib/referrals/ledger),
 * the same one the admin page and the payout run use.
 *
 * Every action answers in place, under the control that asked, and keeps the
 * keyboard where it was or moves it to what the action made.
 */

interface Props {
  initialView: ReferrerView
  needsTerms: boolean
  terms: TermsSection[]
  /** One real fare with the code and the commission on it (app/referrals/page.tsx). */
  example: ReferralExample
  lastSignInAt: string | null
  provider: 'google' | 'email'
}

type Api = { ok: boolean; status: number; json: Record<string, unknown> }
type Take = (r: Api) => boolean

async function call(path: string, body: Record<string, unknown>): Promise<Api> {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) })
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
    return { ok: res.ok, status: res.status, json }
  } catch {
    return { ok: false, status: 0, json: { error: 'No connection. Check your internet and try again.' } }
  }
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there'

/** Copy text; false when the browser will not (an old browser, a refused permission). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/**
 * The phone's own share sheet where there is one (WhatsApp, Instagram, Messages), else the words are copied.
 * Called straight from the tap, so the browser lets the sheet open.
 */
async function shareText(text: string): Promise<'shared' | 'cancelled' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text })
      return 'shared'
    } catch (e) {
      if ((e as { name?: string } | null)?.name === 'AbortError') return 'cancelled'
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed'
}

/* Icons: drawn, 18px, hidden from screen readers (the button's words name it). */
const svg = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false }
const IconCopy = () => <svg {...svg}><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
const IconCheck = () => <svg {...svg}><path d="M20 6 9 17l-5-5" /></svg>
const IconShare = () => <svg {...svg}><path d="M12 3v12" /><path d="m7 8 5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
const IconPlus = () => <svg {...svg}><path d="M12 5v14M5 12h14" /></svg>
const IconBank = () => <svg {...svg}><path d="M3 10h18" /><path d="m12 3 9 5H3l9-5Z" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" /><path d="M3 21h18" /></svg>

/** A label that changes for a moment ("Copy code", then "Copied") without the button changing width. */
function Swap({ on, off, onText }: { on: boolean; off: string; onText: string }) {
  return (
    <span className="ref-swap">
      <span className={on ? 'is-hidden' : undefined}>{off}</span>
      <span className={on ? undefined : 'is-hidden'}>{onText}</span>
    </span>
  )
}

export default function ReferralApp(props: Props) {
  const [view, setView] = useState(props.initialView)
  const [needsTerms, setNeedsTerms] = useState(props.needsTerms)
  const codeInput = useRef<HTMLInputElement>(null)
  // Once the terms are agreed, the page opens at the top with the first code's field focused. After the page
  // has rendered (an effect, not the next frame: Safari can paint a frame before React has put the field there).
  const [toCode, setToCode] = useState(false)
  useEffect(() => {
    if (needsTerms || !toCode) return
    window.scrollTo({ top: 0 })
    // A partner who already has a code (agreeing to new terms) has no first-code field: their codes take the keyboard.
    ;(codeInput.current ?? document.getElementById('ref-codes-title'))?.focus()
    setToCode(false)
  }, [needsTerms, toCode])

  // An answer from the server: the fresh view, or, if it could not be read, the page again.
  const take = useCallback((r: Api): boolean => {
    if (r.status === 401) { window.location.assign('/referrals/login'); return false }
    if (r.ok && r.json.view) { setView(r.json.view as ReferrerView); return true }
    if (r.ok) { window.location.reload(); return true }
    return false
  }, [])

  if (needsTerms) {
    return (
      <Welcome view={view} terms={props.terms} example={props.example} onAccepted={(r) => {
        if (take(r)) {
          setNeedsTerms(false)
          setToCode(true)
        }
      }} />
    )
  }
  return <Dashboard view={view} take={take} terms={props.terms} example={props.example} lastSignInAt={props.lastSignInAt} provider={props.provider} codeInput={codeInput} />
}

/* ── Set-up progress ─────────────────────────────────────────────────── */

/**
 * Four segments and the step that is next, in words. On a phone only the next step is named (the four
 * names do not fit a row); from 640px each segment carries its name. A screen reader hears the list.
 */
function Progress({ done, headingId }: { done: readonly boolean[]; headingId?: string }) {
  const next = done.findIndex((d) => !d)
  const count = done.filter(Boolean).length
  const caption = next === -1
    ? <>All {SETUP_STEPS.length} steps done</>
    : <>Step {next + 1} of {SETUP_STEPS.length}: <strong>{SETUP_STEPS[next]}</strong></>
  return (
    <div className="ref-progress">
      {headingId ? <h2 className="ref-progress-label" id={headingId} tabIndex={-1}>{caption}</h2> : <p className="ref-progress-label">{caption}</p>}
      <ol className="ref-progress-steps" aria-label={`Set-up: ${count} of ${SETUP_STEPS.length} steps done`}>
        {SETUP_STEPS.map((s, i) => (
          <li key={s} className={done[i] ? 'is-done' : i === next ? 'is-now' : undefined} aria-current={i === next ? 'step' : undefined}>
            <span className="ref-progress-name">{s}<span className="sr-only">{done[i] ? ', done' : i === next ? ', next' : ''}</span></span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The worked example as a receipt: the fare, what guests pay with the code (and save), and the commission. */
function Example({ example }: { example: ReferralExample }) {
  const f = example.figures
  if (!f) return <p className="ref-card-lead">{example.sentence}</p>
  return (
    <figure className="ref-example">
      <figcaption className="ref-example-what">{f.what}</figcaption>
      <dl className="ref-receipt">
        <div>
          <dt>The price</dt>
          <dd>{usd(f.priceCents)}</dd>
        </div>
        <div>
          <dt>With your code, your guests pay</dt>
          <dd>{usd(f.paidCents)}<span className="ref-receipt-sub">They save {usd(f.priceCents - f.paidCents)}</span></dd>
        </div>
        <div className="ref-receipt-you">
          <dt>You earn</dt>
          <dd>{usd(f.earnCents)}</dd>
        </div>
      </dl>
    </figure>
  )
}

/* ── The first step: who you are, and the terms ──────────────────────── */

function Welcome({ view, terms, example, onAccepted }: { view: ReferrerView; terms: TermsSection[]; example: ReferralExample; onAccepted: (r: Api) => void }) {
  const [name, setName] = useState(view.me.name)
  const [business, setBusiness] = useState(view.me.business ?? '')
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState<{ field: string | null; message: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const agreeRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) { setError({ field: 'name', message: 'Type your name.' }); nameRef.current?.focus(); return }
    if (!agree) { setError({ field: 'accept', message: 'Tick the box to agree to the referral terms.' }); agreeRef.current?.focus(); return }
    setBusy(true)
    setError(null)
    const r = await call('/api/referrals', { action: 'accept_terms', name, business, accept: true })
    setBusy(false)
    if (r.ok) { onAccepted(r); return }
    setError({ field: (r.json.field as string) ?? null, message: (r.json.error as string) ?? 'That did not save. Try again in a moment.' })
  }

  return (
    <>
      {view.me.business && <p className="ref-eyebrow">{view.me.business}</p>}
      <h1 className="ref-h1">Welcome, {firstName(view.me.name)}.</h1>
      <p className="ref-lead">
        Send your guests to MAPL Tours Jamaica. They save {view.me.discount}% on airport rides and tours with your code, and you earn {percentText(view.me.percent)} of what they pay.
      </p>
      <Progress done={[true, false, false, false]} />

      {example.figures && (
        <section className="ref-card" aria-labelledby="ref-example-title">
          <div className="ref-card-head"><h2 className="ref-card-title" id="ref-example-title">What one booking earns you</h2></div>
          <div className="ref-card-body">
            <Example example={example} />
            <p className="ref-hint ref-after">We pay every Monday for trips that have happened, free, into your Wise account.</p>
          </div>
        </section>
      )}

      <section className="ref-card" aria-labelledby="ref-terms-title">
        <div className="ref-card-head"><h2 className="ref-card-title" id="ref-terms-title">Your details and the terms</h2></div>
        <form className="ref-card-body" onSubmit={submit} noValidate>
          {!example.figures && <p className="ref-card-lead">{example.sentence}</p>}
          <div className="ref-pair">
            <div className="ref-field">
              <label className="ref-label" htmlFor="ref-name">Your name</label>
              <input ref={nameRef} id="ref-name" className="ref-input" type="text" autoComplete="name" value={name} maxLength={120}
                onChange={(e) => setName(e.target.value)} aria-invalid={error?.field === 'name' || undefined} aria-describedby={error?.field === 'name' ? 'ref-welcome-err' : undefined} />
            </div>
            <div className="ref-field">
              <label className="ref-label" htmlFor="ref-business">Business <span className="ref-opt">(optional)</span></label>
              <input id="ref-business" className="ref-input" type="text" autoComplete="organization" value={business} maxLength={120} onChange={(e) => setBusiness(e.target.value)} />
            </div>
          </div>
          <details className="ref-details">
            <summary>Read the referral terms</summary>
            <TermsList terms={terms} />
          </details>
          <label className="ref-check" htmlFor="ref-agree">
            <input ref={agreeRef} id="ref-agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
              aria-invalid={error?.field === 'accept' || undefined} aria-describedby={error?.field === 'accept' ? 'ref-welcome-err' : undefined} />
            <span>I agree to the referral terms.</span>
          </label>
          <p id="ref-welcome-err" className={error ? 'ref-status ref-status--error' : 'ref-status'} role="alert">{error?.message ?? ''}</p>
          <div className="ref-actions ref-actions--stack ref-after">
            <button type="submit" className="btn-primary ref-btn" aria-disabled={busy || undefined} data-busy={busy ? '' : undefined}>
              {busy ? 'Saving' : 'Agree and continue'}
            </button>
          </div>
        </form>
      </section>
      <p className="ref-hint">Questions? Write to <a href="mailto:contact@mapltours.com">contact@mapltours.com</a>.</p>
    </>
  )
}

function TermsList({ terms }: { terms: TermsSection[] }) {
  return (
    <ol className="ref-terms">
      {terms.map((t) => (
        <li key={t.title}><h3>{t.title}</h3><p>{t.body}</p></li>
      ))}
    </ol>
  )
}

/* ── The page a referrer comes back to ───────────────────────────────── */

function Dashboard({ view, take, terms, example, lastSignInAt, provider, codeInput }: {
  view: ReferrerView
  take: Take
  terms: TermsSection[]
  example: ReferralExample
  lastSignInAt: string | null
  provider: 'google' | 'email'
  codeInput: React.RefObject<HTMLInputElement>
}) {
  const live = view.codes.filter((c) => c.state !== 'retired')
  const setup = setupState({ liveCodes: live.length, hasAccount: !!view.account })
  const active = view.earnings.length > 0 || view.payouts.length > 0

  // A code just made (it may have been made in the set-up card, which then moves on): its row takes the keyboard.
  const [fresh, setFresh] = useState<string | null>(null)
  // The codes card's own line: a code made or retired.
  const [codesNote, setCodesNote] = useState<string | null>(null)
  const made = (code: string, message: string) => { setCodesNote(message); setFresh(code) }

  // The payout account's answer, said in the "Where we pay you" card (the set-up card leaves once it is saved).
  const [accountNote, setAccountNote] = useState<string | null>(null)
  const [accountFocus, setAccountFocus] = useState(0)
  const accountTitle = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!accountFocus) return
    const t = requestAnimationFrame(() => accountTitle.current?.focus())
    return () => cancelAnimationFrame(t)
  }, [accountFocus])
  const accountSaved = (message: string) => { setAccountNote(message); setAccountFocus((n) => n + 1) }

  // The Wise form's open state and values belong to the page: it is shown in the set-up card while that is the
  // step, else under "Where we pay you", and a form open when the step changes moves with what was typed. Open, it
  // also widens its card (beside the payouts it would be a narrow column).
  const [accountOpen, setAccountOpen] = useState(false)
  const accountForm = useState<PayoutValues>(() => emptyPayoutValues(view.account?.holder ?? view.me.name))
  const accountProps = {
    view, take, lastSignInAt, provider, note: accountNote, onSaved: accountSaved, onOpen: () => setAccountNote(null),
    open: accountOpen, setOpen: setAccountOpen, form: accountForm,
  }

  // Set-up finished during this visit: the set-up card stays where the partner is, its four segments full,
  // with the answer and the next thing to do (share), until they close it. Saving the Wise account in the
  // card moves the keyboard to its heading; a first code made last keeps the keyboard on the new code.
  const [doneNote, setDoneNote] = useState<string | null>(null)
  const [justDone, setJustDone] = useState(false)
  const lastNext = useRef(setup.next)
  useEffect(() => {
    if (lastNext.current && !setup.next) setJustDone(true)
    lastNext.current = setup.next
  }, [setup.next])
  useEffect(() => {
    if (!justDone || !doneNote) return
    const t = requestAnimationFrame(() => document.getElementById('ref-done-title')?.focus())
    return () => cancelAnimationFrame(t)
  }, [justDone, doneNote])
  const firstLive = view.codes.find((c) => c.state === 'active')
  // What to do now that set-up is done: share, unless no code works yet (paused by the partner, or by MAPL).
  const doneNext = firstLive ? 'You are ready: share your code with your guests.'
    : view.me.status !== 'active' ? 'Your codes are paused for now, as the note at the top says.'
    : view.codes.some((c) => c.state === 'paused') ? 'Resume a code under Your codes to start sharing it.'
    : 'MAPL Tours Jamaica has paused your codes for now. Write to contact@mapltours.com to ask why.'

  return (
    <>
      {view.me.business && <p className="ref-eyebrow">{view.me.business}</p>}
      <h1 className="ref-h1 ref-h1--dash">Your referrals</h1>
      {view.latest
        ? <p className="ref-latest">{view.latest}</p>
        : <p className="ref-lead">Your guests save {view.me.discount}% with your codes, and you earn {percentText(view.me.percent)} of what they pay.</p>}
      {view.me.status === 'paused' && (
        <p className="ref-note" role="status">MAPL Tours Jamaica has paused your codes and payouts for now. Write to <a href="mailto:contact@mapltours.com">contact@mapltours.com</a> to ask why.</p>
      )}

      {setup.next && (
        <section className="ref-card ref-setup" aria-labelledby="ref-setup-title">
          <div className="ref-card-body">
            <Progress done={setup.done} headingId="ref-setup-title" />
            <div className="ref-step-in" key={setup.next}>
              {setup.next === 'code'
                ? <NewCode view={view} take={take} inputRef={codeInput} onMade={made} first />
                : <AccountPanel {...accountProps} onSaved={setDoneNote} embedded />}
            </div>
          </div>
        </section>
      )}
      {!setup.next && justDone && (
        <section className="ref-card ref-setup ref-done" aria-labelledby="ref-done-title">
          <div className="ref-card-body ref-step-in">
            <Progress done={setup.done} headingId="ref-done-title" />
            <p className="ref-card-lead">{doneNote ? `${doneNote} ` : ''}{doneNext}</p>
            {firstLive && <ShareFirst code={firstLive.code} discount={view.me.discount} />}
            <div className="ref-actions ref-after-sm">
              <button type="button" className="ref-text-btn" onClick={() => { setJustDone(false); setDoneNote(null); requestAnimationFrame(() => document.getElementById('ref-codes-title')?.focus()) }}>Close</button>
            </div>
          </div>
        </section>
      )}

      {active && <Summary view={view} />}
      {view.codes.length > 0 && (
        <Codes view={view} take={take} fresh={fresh} onFocused={() => setFresh(null)} note={codesNote} setNote={setCodesNote} onMade={made} />
      )}
      <Bookings view={view} />
      <div className="ref-duo">
        <Payouts view={view} />
        {setup.next !== 'account' && (
          <section className={accountOpen ? 'ref-card ref-card--wide' : 'ref-card'} aria-labelledby="ref-account-title" id="account">
            <div className="ref-card-head"><h2 className="ref-card-title" id="ref-account-title" ref={accountTitle} tabIndex={-1}>Where we pay you</h2></div>
            <div className="ref-card-body"><AccountPanel {...accountProps} /></div>
          </section>
        )}
      </div>
      <HowItWorks view={view} terms={terms} example={example} />
    </>
  )
}

/* ── The figures ─────────────────────────────────────────────────────── */

function Summary({ view }: { view: ReferrerView }) {
  const n = view.next
  const due = n.amountCents > 0 && !n.block
  const nextNote =
    n.block === 'paused' ? 'Paused by MAPL Tours Jamaica'
    : n.block === 'no_account' ? 'Add your Wise account to be paid'
    : n.block === 'account_hold' ? `New account: payouts start ${shortDay(n.holdUntilDay ?? n.day, view.today)}`
    : n.block === 'earlier_payout' ? 'On hold while we sort out an earlier payout'
    : n.block === 'below_minimum' ? 'Under US$1: it waits for the next payout'
    : n.amountCents > 0 ? dayText(n.day, { weekday: true, todayYmd: view.today })
    : 'Nothing due yet. Payouts go on Mondays.'
  return (
    <section className="ref-summary" aria-label="Your figures">
      <dl className={n.block && n.amountCents > 0 ? 'ref-sum-hero ref-sum-hero--held' : 'ref-sum-hero'}>
        <div>
          <dt>Next payout</dt>
          <dd className="ref-sum-value">{usd(n.amountCents)}</dd>
          <dd className="ref-sum-note">{nextNote}</dd>
          {due && view.account && <dd className="ref-sum-to">To your Wise account ending {view.account.last4}</dd>}
        </div>
      </dl>
      <dl className="ref-sum-rest">
        <div className="ref-sum-item">
          <dt>Not paid yet</dt>
          <dd className="ref-sum-value">{usd(view.totals.waitingCents)}</dd>
          <dd className="ref-sum-note">Including the next payout</dd>
        </div>
        <div className="ref-sum-item">
          <dt>Paid to you</dt>
          <dd className="ref-sum-value">{usd(view.totals.paidCents)}</dd>
          <dd className="ref-sum-note">Since you joined</dd>
        </div>
        <div className="ref-sum-item">
          <dt>Bookings</dt>
          <dd className="ref-sum-value">{view.totals.bookings}</dd>
          <dd className="ref-sum-note">Counted so far</dd>
        </div>
      </dl>
    </section>
  )
}

/* ── Codes ───────────────────────────────────────────────────────────── */

function stateChip(c: CodeView) {
  switch (c.state) {
    case 'active': return <span className="ref-chip ref-chip--good">Live</span>
    case 'paused': return <span className="ref-chip ref-chip--off">Paused</span>
    case 'held': return <span className="ref-chip ref-chip--wait">Paused by MAPL</span>
    case 'retired': return <span className="ref-chip ref-chip--off">Retired</span>
  }
}

function Codes({ view, take, fresh, onFocused, note, setNote, onMade }: {
  view: ReferrerView
  take: Take
  fresh: string | null
  onFocused: () => void
  note: string | null
  setNote: (s: string | null) => void
  onMade: (code: string, message: string) => void
}) {
  const live = view.codes.filter((c) => c.state !== 'retired')
  const retired = view.codes.filter((c) => c.state === 'retired')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmRetire, setConfirmRetire] = useState<string | null>(null)
  const [rowStatus, setRowStatus] = useState<{ id: string; text: string; error?: boolean } | null>(null)
  // A copy is confirmed on the button itself for a moment, and said once to a screen reader.
  const [copied, setCopied] = useState<{ id: string; what: 'code' | 'message' } | null>(null)
  const [said, setSaid] = useState('')
  const timers = useRef<number[]>([])
  const [glow, setGlow] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({})
  const addId = useId()
  const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus())
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }

  function flash(c: CodeView, what: 'code' | 'message', words: string | null) {
    setCopied({ id: c.id, what })
    later(() => setCopied((x) => (x && x.id === c.id && x.what === what ? null : x)), 2400)
    if (!words) return
    // Cleared first, so the same words said twice are heard twice.
    setSaid('')
    later(() => setSaid(words), 60)
  }

  async function act(c: CodeView, action: 'pause' | 'resume' | 'retire') {
    if (busyId) return
    setBusyId(c.id)
    setRowStatus(null)
    setNote(null)
    const r = await call('/api/referrals', { action: 'code_status', id: c.id, action2: action })
    setBusyId(null)
    setConfirmRetire(null)
    const ok = take(r)
    if (ok && action === 'retire') {
      // The row leaves the list (and its status line with it), so the answer is said under the list.
      setNote(`${c.code} is retired. Nobody can use it now. Bookings already made with it still count.`)
      focusSoon('ref-codes-title')
      return
    }
    if (ok) {
      setRowStatus({ id: c.id, text: action === 'pause' ? `${c.code} is paused. Guests cannot use it until you resume it.` : `${c.code} works again.` })
    } else {
      setRowStatus({ id: c.id, text: (r.json.error as string) ?? 'That did not save. Try again.', error: true })
    }
    // Focus stays with the control that was used (it is the same button after a pause or a resume).
    focusSoon(action === 'retire' ? `ref-retire-${c.id}` : `ref-toggle-${c.id}`)
  }

  async function copyCode(c: CodeView) {
    setRowStatus(null)
    if (await copyText(c.code)) flash(c, 'code', `${c.code} copied.`)
    else setRowStatus({ id: c.id, text: `Copy did not work here. The code is ${c.code}.`, error: true })
  }

  async function share(c: CodeView) {
    setRowStatus(null)
    const out = await shareText(shareMessage(c.code, view.me.discount))
    if (out === 'copied') {
      // The row's own line says it (it is a live region too), so the hidden one is cleared and stays quiet:
      // said once, not twice, and no earlier "copied" left in it.
      setSaid('')
      flash(c, 'message', null)
      setRowStatus({ id: c.id, text: 'Message copied. Paste it wherever you share with guests.' })
    } else if (out === 'failed') {
      setRowStatus({ id: c.id, text: `Sharing did not work here. The code is ${c.code}.`, error: true })
    }
  }

  // The new code's row takes the keyboard once the fresh view has it, and glows once.
  useEffect(() => {
    if (!fresh) return
    const c = view.codes.find((x) => x.code === fresh)
    if (!c) return
    rowRefs.current[c.id]?.focus()
    setGlow(c.id)
    later(() => setGlow((g) => (g === c.id ? null : g)), 2600)
    onFocused()
  }, [fresh, view.codes]) // eslint-disable-line react-hooks/exhaustive-deps

  const paused = view.me.status !== 'active'
  const full = live.length >= view.maxCodes
  const on = (c: CodeView, what: 'code' | 'message') => copied?.id === c.id && copied.what === what

  return (
    <section className="ref-card" aria-labelledby="ref-codes-title" id="codes">
      <div className="ref-card-head">
        <h2 className="ref-card-title" id="ref-codes-title" tabIndex={-1}>Your codes</h2>
        <span className="ref-card-meta">{live.length} of {view.maxCodes}</span>
      </div>
      <div className="ref-card-body">
        <p className="sr-only" role="status">{said}</p>
        {live.length > 0 && (
          <ul className="ref-codes">
            {live.map((c) => (
              <li key={c.id} className={`ref-code${glow === c.id ? ' ref-code--new' : ''}`} tabIndex={-1} ref={(el) => { rowRefs.current[c.id] = el }}
                aria-labelledby={[`ref-code-${c.id}`, `ref-code-${c.id}-state`, c.label ? `ref-code-${c.id}-label` : ''].filter(Boolean).join(' ')}>
                <div className="ref-code-top">
                  <span className={`ref-ticket${c.state === 'active' ? '' : ' ref-ticket--off'}`}><span className="ref-code-name" id={`ref-code-${c.id}`}>{c.code}</span></span>
                  <span id={`ref-code-${c.id}-state`}>{stateChip(c)}</span>
                </div>
                {c.label && <p className="ref-code-label" id={`ref-code-${c.id}-label`}>{c.label}</p>}
                <p className="ref-code-stats">
                  {c.bookings === 0 ? 'No bookings yet.' : `${c.bookings} booking${c.bookings === 1 ? '' : 's'} · guests saved ${usd(c.guestsSavedCents)} · you earned ${usd(c.earnedCents)}`}
                </p>
                {c.state === 'paused' && <p className="ref-code-off">Guests cannot use it until you resume it.</p>}
                {c.state === 'held' && <p className="ref-code-off">MAPL Tours Jamaica has paused this code. Write to <a href="mailto:contact@mapltours.com">contact@mapltours.com</a> to ask why.</p>}
                {/* The row's actions, its retire question and its answer: one block, so an empty answer line takes no room. */}
                <div className="ref-code-foot">
                <div className="ref-code-actions">
                  {c.state === 'active' && (
                    // Only a code guests can use is offered for sharing.
                    <span className="ref-share">
                      <button type="button" className="ref-pill ref-pill--main" data-done={on(c, 'message') || undefined} onClick={() => share(c)}>
                        {on(c, 'message') ? <IconCheck /> : <IconShare />}
                        <Swap on={on(c, 'message')} off="Share" onText="Copied" /><span className="sr-only"> {c.code}</span>
                      </button>
                      <button type="button" className="ref-pill" data-done={on(c, 'code') || undefined} onClick={() => copyCode(c)}>
                        {on(c, 'code') ? <IconCheck /> : <IconCopy />}
                        <Swap on={on(c, 'code')} off="Copy code" onText="Copied" /><span className="sr-only"> {c.code}</span>
                      </button>
                    </span>
                  )}
                  {confirmRetire !== c.id && (
                    // Managing the code: one group, so Pause or Resume and Retire wrap together, never apart.
                    <span className="ref-manage">
                      {(c.state === 'active' || c.state === 'paused') && (
                        <button type="button" id={`ref-toggle-${c.id}`} className="ref-text-btn ref-text-btn--quiet" onClick={() => act(c, c.state === 'active' ? 'pause' : 'resume')} aria-disabled={busyId ? true : undefined}>
                          {c.state === 'active' ? 'Pause' : 'Resume'}<span className="sr-only"> {c.code}</span>
                        </button>
                      )}
                      <button type="button" id={`ref-retire-${c.id}`} className="ref-text-btn ref-text-btn--quiet" onClick={() => { setConfirmRetire(c.id); setRowStatus(null); focusSoon(`ref-keep-${c.id}`) }}>Retire<span className="sr-only"> {c.code}</span></button>
                    </span>
                  )}
                </div>
                {confirmRetire === c.id && (
                  // The question in place of Pause and Retire, the safe answer focused first.
                  <div className="ref-retire-ask" role="group" aria-labelledby={`ref-retire-q-${c.id}`}>
                    <p className="ref-hint" id={`ref-retire-q-${c.id}`}>Retire {c.code} for good? Nobody can use it again.</p>
                    <button type="button" className="ref-text-btn ref-text-btn--danger" onClick={() => act(c, 'retire')} aria-disabled={busyId ? true : undefined}>Yes, retire it</button>
                    <button type="button" id={`ref-keep-${c.id}`} className="ref-text-btn" onClick={() => { setConfirmRetire(null); focusSoon(`ref-retire-${c.id}`) }}>Keep it</button>
                  </div>
                )}
                <p className={rowStatus?.id === c.id && rowStatus.error ? 'ref-status ref-status--error' : 'ref-status'} role="status">
                  {rowStatus?.id === c.id ? rowStatus.text : ''}
                </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="ref-status" role="status">{note ?? ''}</p>
        {live.length > 0 && (
          paused ? <p className="ref-note ref-note--plain ref-after">New codes cannot be made while your referrals are paused.</p>
          : full ? <p className="ref-note ref-note--plain ref-after">You have {view.maxCodes} codes, the most you can hold. Retire one to make room for another.</p>
          : adding ? (
            <NewCode view={view} take={take} autoFocus
              onMade={(code, message) => { setAdding(false); onMade(code, message) }}
              onCancel={() => { setAdding(false); focusSoon(addId) }} />
          ) : (
            <button type="button" id={addId} className="ref-add" onClick={() => { setAdding(true); setNote(null) }}>
              <IconPlus />Make another code
            </button>
          )
        )}
        {retired.length > 0 && (
          <details className="ref-retired">
            <summary>Retired codes ({retired.length})</summary>
            <ul className="ref-list ref-after-sm">
              {retired.map((c) => (
                <li key={c.id} className="ref-item">
                  <span className="ref-item-what">{c.code}</span>
                  <span className="ref-item-amount">{usd(c.earnedCents)}</span>
                  <span className="ref-item-sub">{c.bookings} booking{c.bookings === 1 ? '' : 's'}{c.retiredAt ? ` · retired ${shortDay(c.retiredAt.slice(0, 10), view.today)}` : ''}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  )
}

function NewCode({ view, take, inputRef, onMade, first = false, autoFocus = false, onCancel }: {
  view: ReferrerView
  take: Take
  inputRef?: React.RefObject<HTMLInputElement>
  onMade: (code: string, message: string) => void
  /** The first code, in the set-up card: no heading of its own (the step names it), and ideas to start from. */
  first?: boolean
  autoFocus?: boolean
  onCancel?: () => void
}) {
  const id = useId()
  const own = useRef<HTMLInputElement>(null)
  const codeInput = inputRef ?? own
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [check, setCheck] = useState<{ code: string; available: boolean; message: string | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const norm = normalizeReferralCode(code)
  const live = view.codes.filter((c) => c.state !== 'retired').length
  const full = live >= view.maxCodes
  const paused = view.me.status !== 'active'
  const hadCodes = view.codes.length > 0

  useEffect(() => { if (autoFocus) codeInput.current?.focus() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Is it free? Asked a moment after typing stops, only for a code the rules allow.
  useEffect(() => {
    setCheck(null)
    if (!norm || codeProblem(norm)) return
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/referrals?check=${encodeURIComponent(norm)}`, { credentials: 'same-origin' })
        if (res.ok) setCheck(await res.json())
      } catch { /* the create answers anyway */ }
    }, 450)
    return () => clearTimeout(t)
  }, [norm])

  const problem = norm && codeProblem(norm)
  const liveMsg = error ?? (problem ? codeProblemMessage(problem) : check && check.code === norm && !check.available ? check.message : null)
  const good = !liveMsg && check && check.code === norm && check.available ? `${norm} is free.` : null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const p = codeProblem(norm)
    if (p) { setError(codeProblemMessage(p)); codeInput.current?.focus(); return }
    setBusy(true)
    setError(null)
    const r = await call('/api/referrals', { action: 'create_code', code: norm, label })
    setBusy(false)
    if (r.ok) {
      take(r)
      setCode('')
      setLabel('')
      setCheck(null)
      onMade(norm, (r.json.message as string) ?? `${norm} is ready.`)
      return
    }
    if (r.status === 401) { take(r); return }
    setError((r.json.error as string) ?? 'That code did not save. Try again.')
    codeInput.current?.focus()
  }

  if (paused) return <p className="ref-note ref-note--plain">New codes cannot be made while your referrals are paused.</p>
  if (full) return <p className="ref-note ref-note--plain">You have {view.maxCodes} codes, the most you can hold. Retire one to make room for another.</p>

  return (
    <form className={first ? 'ref-new ref-new--first' : 'ref-new'} onSubmit={submit} noValidate aria-label={first ? 'Create a code' : 'Make another code'}>
      {first ? (
        <p className="ref-card-lead">
          {hadCodes ? 'Your retired codes no longer work, so make a new one. ' : ''}Your guests type it at checkout and save {view.me.discount}%. Pick something short that is easy to say and spell.
        </p>
      ) : (
        <>
          <p className="ref-card-ask">Make another code</p>
          <p className="ref-hint ref-before">Make one for each place you share it, like your welcome book or WhatsApp, to see which one works best.</p>
        </>
      )}
      <div className="ref-new-row">
        <div className="ref-field">
          <label className="ref-label" htmlFor={`${id}-code`}>Code</label>
          <input ref={codeInput} id={`${id}-code`} className="ref-input ref-input--code" type="text" value={code} maxLength={24}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="For example, VILLA5"
            onChange={(e) => { setCode(e.target.value); setError(null) }}
            aria-invalid={liveMsg ? true : undefined} aria-describedby={`${id}-hint ${id}-msg`} />
          <p className="ref-hint" id={`${id}-hint`}>4 to 16 letters and numbers.</p>
        </div>
        <div className="ref-field">
          <label className="ref-label" htmlFor={`${id}-label`}>Where you&rsquo;ll share it <span className="ref-opt">(optional)</span></label>
          <input id={`${id}-label`} className="ref-input" type="text" value={label} maxLength={LABEL_MAX_LENGTH} placeholder="For example, welcome book"
            onChange={(e) => setLabel(e.target.value)} aria-describedby={`${id}-label-hint`} />
          <p className="ref-hint" id={`${id}-label-hint`}>Only you see this.</p>
        </div>
      </div>
      <p id={`${id}-msg`} className={liveMsg ? 'ref-error' : good ? 'ref-good' : 'ref-status'} role="status">{liveMsg ?? good ?? ''}</p>
      {first && !hadCodes && view.suggestions.length > 0 && !code && (
        <p className="ref-suggest">
          Ideas:
          {view.suggestions.map((s) => (
            <button key={s} type="button" onClick={() => { setCode(s); codeInput.current?.focus() }} aria-label={`Use ${s}`}>{s}</button>
          ))}
        </p>
      )}
      <div className="ref-actions ref-actions--stack ref-after">
        <button type="submit" className="btn-primary ref-btn" aria-disabled={busy || !!problem || undefined} data-busy={busy ? '' : undefined}>
          {busy ? 'Creating' : 'Create code'}
        </button>
        {onCancel && <button type="button" className="ref-text-btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}

/* ── Bookings and payouts ────────────────────────────────────────────── */

function earningState(e: EarningView, today: string): { chip: React.ReactNode; text: string } {
  switch (e.status) {
    case 'upcoming': return { chip: <span className="ref-chip ref-chip--wait">After the trip</span>, text: e.payDay ? `In the payout on ${dayText(e.payDay, { weekday: true, todayYmd: today })}, once the trip has happened.` : 'In a payout once the trip has happened.' }
    case 'ready': return { chip: <span className="ref-chip ref-chip--good">Ready</span>, text: e.payDay ? `In the payout on ${dayText(e.payDay, { weekday: true, todayYmd: today })}.` : 'In the next payout.' }
    case 'sending': return { chip: <span className="ref-chip ref-chip--wait">Being paid</span>, text: 'On its way to your Wise account.' }
    case 'paid': return { chip: <span className="ref-chip ref-chip--good">Paid</span>, text: e.paidDay ? `Paid ${dayText(e.paidDay, { todayYmd: today })}.` : 'Paid.' }
    case 'held': return { chip: <span className="ref-chip ref-chip--wait">On hold</span>, text: 'The guest asked to cancel. If the trip goes ahead, it counts.' }
    case 'cancelled': return { chip: <span className="ref-chip ref-chip--off">Cancelled</span>, text: 'The booking was refunded, so there is no commission.' }
    case 'void': return { chip: <span className="ref-chip ref-chip--off">Not counted</span>, text: e.note ? (/[.!?]$/.test(e.note) ? e.note : `${e.note}.`) : 'MAPL Tours Jamaica did not count this booking.' }
    case 'check': return { chip: <span className="ref-chip ref-chip--wait">Being checked</span>, text: 'We are checking this booking. Nothing is lost.' }
  }
}

function EarningItem({ e, today }: { e: EarningView; today: string }) {
  const s = earningState(e, today)
  const none = e.status === 'cancelled' || e.status === 'void'
  return (
    <li className="ref-item">
      <span className="ref-item-what">{e.what}</span>
      {none ? (
        // Not earned: the figure stays for reference, struck and quiet, and said in words to a screen reader.
        <span className="ref-item-amount ref-item-amount--none"><s>{usd(e.commissionCents)}</s><span className="sr-only"> not earned</span></span>
      ) : (
        <span className="ref-item-amount">{usd(e.commissionCents)}</span>
      )}
      <span className="ref-item-sub">{e.days} · {e.code} · guest paid {usd(e.guestPaidCents)} · {e.capped ? 'less than ' : ''}{percentText(e.percent)}{e.capped ? ' (the guest also used a reward)' : ''}</span>
      <span className="ref-item-state">{s.chip}<span>{s.text}</span></span>
    </li>
  )
}

/** Paid bookings shown before "Show all": the newest few, the rest one tap away. */
const PAID_SHOWN = 5
/** The view carries a partner's newest 200 bookings (lib/referrals/ledger composeReferrerView). */
const EARNINGS_SHOWN = 200

function Bookings({ view }: { view: ReferrerView }) {
  const [allPaid, setAllPaid] = useState(false)
  const coming = view.earnings.filter((e) => earningGroup(e.status) === 'coming')
  const paid = view.earnings.filter((e) => earningGroup(e.status) === 'paid')
  const none = view.earnings.filter((e) => earningGroup(e.status) === 'none')
  const paidShown = allPaid ? paid : paid.slice(0, PAID_SHOWN)
  const firstLive = view.codes.find((c) => c.state === 'active')
  // Each group's total is the sum of the bookings it lists (the same as the figures above until a partner has more
  // than the newest 200 the page carries, when the card says so).
  const sum = (list: EarningView[]) => list.reduce((t, e) => t + e.commissionCents, 0)
  const newest = view.earnings.length >= EARNINGS_SHOWN
  return (
    <section className="ref-card" aria-labelledby="ref-bookings-title" id="bookings">
      <div className="ref-card-head">
        <h2 className="ref-card-title" id="ref-bookings-title">Bookings with your codes</h2>
        {view.earnings.length > 0 && <span className="ref-card-meta">{newest ? `Newest ${EARNINGS_SHOWN}` : view.earnings.length}</span>}
      </div>
      <div className="ref-card-body">
        {view.earnings.length === 0 ? (
          <div className="ref-empty">
            <p className="ref-empty-title">Your first booking will show here</p>
            <p className="ref-empty-text">
              When a guest books with {firstLive ? <>your code <strong className="ref-code-inline">{firstLive.code}</strong></> : 'one of your codes'}, you will see what they booked, what you earn, and the Monday it is paid.
            </p>
            {firstLive && <ShareFirst code={firstLive.code} discount={view.me.discount} />}
          </div>
        ) : (
          <>
            {coming.length > 0 && (
              <div className="ref-group" role="group" aria-labelledby="ref-g-coming">
                <h3 className="ref-group-title" id="ref-g-coming"><span>Coming to you</span><span className="ref-group-total">{usd(sum(coming))}</span></h3>
                <ul className="ref-list">{coming.map((e) => <EarningItem key={e.id} e={e} today={view.today} />)}</ul>
              </div>
            )}
            {paid.length > 0 && (
              <div className="ref-group" role="group" aria-labelledby="ref-g-paid">
                <h3 className="ref-group-title" id="ref-g-paid"><span>Paid to you</span><span className="ref-group-total">{usd(sum(paid))}</span></h3>
                <ul className="ref-list">{paidShown.map((e) => <EarningItem key={e.id} e={e} today={view.today} />)}</ul>
                {!allPaid && paid.length > PAID_SHOWN && (
                  <div className="ref-more"><button type="button" className="ref-text-btn" onClick={() => setAllPaid(true)}>Show all {paid.length} paid bookings</button></div>
                )}
              </div>
            )}
            {none.length > 0 && (
              <details className="ref-group ref-group--none">
                <summary>Not earned ({none.length})</summary>
                <ul className="ref-list ref-after-sm">{none.map((e) => <EarningItem key={e.id} e={e} today={view.today} />)}</ul>
              </details>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** The empty bookings list's one action: share the first live code (the sheet, or the words copied). */
function ShareFirst({ code, discount }: { code: string; discount: number }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])
  async function go() {
    const out = await shareText(shareMessage(code, discount))
    window.clearTimeout(timer.current)
    if (out === 'copied') {
      setState('copied')
      timer.current = window.setTimeout(() => setState('idle'), 2400)
    } else setState(out === 'failed' ? 'failed' : 'idle')
  }
  return (
    <>
      <div className="ref-actions ref-after">
        <button type="button" className="ref-pill ref-pill--main" data-done={state === 'copied' || undefined} onClick={go}>
          {state === 'copied' ? <IconCheck /> : <IconShare />}
          <Swap on={state === 'copied'} off={`Share ${code}`} onText="Message copied" />
        </button>
      </div>
      <p className={state === 'failed' ? 'ref-status ref-status--error' : 'ref-status'} role="status">
        {state === 'copied' ? 'Paste it wherever you share with guests.' : state === 'failed' ? `Sharing did not work here. The code is ${code}.` : ''}
      </p>
    </>
  )
}

function payoutChip(p: PayoutView) {
  switch (p.state) {
    case 'sent': return <span className="ref-chip ref-chip--good">Sent</span>
    case 'on_its_way': return <span className="ref-chip ref-chip--wait">On its way</span>
    case 'needs_attention': return <span className="ref-chip ref-chip--wait">Being checked</span>
    case 'returned': return <span className="ref-chip ref-chip--bad">Came back</span>
    case 'failed': return <span className="ref-chip ref-chip--off">Not sent</span>
  }
}

function Payouts({ view }: { view: ReferrerView }) {
  const n = view.next
  // The payout to come, above the ones sent: only when it will go (an account, nothing holding it).
  const scheduled = n.amountCents > 0 && !n.block && view.account ? view.account : null
  return (
    <section className="ref-card" aria-labelledby="ref-payouts-title" id="payouts">
      <div className="ref-card-head"><h2 className="ref-card-title" id="ref-payouts-title">Payouts</h2></div>
      <div className="ref-card-body">
        {!scheduled && view.payouts.length === 0 ? (
          <p className="ref-empty-text">No payouts yet. We pay every Monday for trips that have happened, free, into your Wise account.</p>
        ) : (
          <ul className="ref-list">
            {scheduled && (
              <li className="ref-item ref-item--next">
                <span className="ref-item-what">{dayText(n.day, { weekday: true, todayYmd: view.today })}</span>
                <span className="ref-item-amount">{usd(n.amountCents)}</span>
                <span className="ref-item-sub">To your Wise account ending {scheduled.last4}</span>
                <span className="ref-item-state"><span className="ref-chip ref-chip--good">Next</span><span>Planned for that morning.</span></span>
              </li>
            )}
            {view.payouts.map((p) => (
              <li key={p.id} className="ref-item">
                <span className="ref-item-what">{dayText(p.day, { todayYmd: view.today })}</span>
                <span className="ref-item-amount">{usd(p.amountCents)}</span>
                <span className="ref-item-sub">{p.trips} trip{p.trips === 1 ? '' : 's'} · Wise account ending {p.last4}</span>
                <span className="ref-item-state">
                  {payoutChip(p)}
                  <span>{p.state === 'returned' ? 'Wise sent it back. We will be in touch.' : p.state === 'needs_attention' ? 'We are checking it with Wise.' : p.state === 'on_its_way' ? 'Wise usually delivers within seconds.' : 'In your Wise account.'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/* ── Where we pay you ────────────────────────────────────────────────── */

function AccountPanel({ view, take, lastSignInAt, provider, note, onSaved, onOpen, open, setOpen, form, embedded = false }: {
  view: ReferrerView
  take: Take
  lastSignInAt: string | null
  provider: 'google' | 'email'
  note: string | null
  onSaved: (message: string) => void
  onOpen: () => void
  /** Kept by the page (see Dashboard), so the form survives moving between the set-up card and its own card. */
  open: boolean
  setOpen: (open: boolean) => void
  form: [PayoutValues, React.Dispatch<React.SetStateAction<PayoutValues>>]
  /** In the set-up card, as its fourth step. */
  embedded?: boolean
}) {
  // The server's word that the sign-in is too old, which outranks the clock here.
  const [reauth, setReauth] = useState(false)
  const a = view.account
  // A sign-in older than the server allows (with five minutes to spare) asks for a fresh one first.
  const fresh = useMemo(() => {
    const t = Date.parse(String(lastSignInAt ?? ''))
    return Number.isFinite(t) && Date.now() - t < (REAUTH_MAX_AGE_MINUTES - 5) * 60_000
  }, [lastSignInAt, open]) // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = view.totals.waitingCents
  const blank = () => emptyPayoutValues(a?.holder ?? view.me.name)
  // Opening starts from a blank form; Cancel closes it and drops what was typed (bank details never linger in memory).
  const start = () => { form[1](blank()); setOpen(true); onOpen() }
  const close = () => { setOpen(false); form[1](blank()) }

  async function signInAgain() {
    const supabase = createClient()
    try { await supabase.auth.signOut() } catch { /* carry on */ }
    if (provider === 'google') {
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent('/referrals')}`, queryParams: { prompt: 'select_account' } },
      })
    } else {
      window.location.assign('/login?redirect=%2Freferrals')
    }
  }

  async function save(values: PayoutAccountInput): Promise<SaveOutcome> {
    const r = await call('/api/referrals/payout-account', { ...values, currentLast4: a?.last4 ?? null })
    if (r.ok) {
      take(r)
      setOpen(false)
      onSaved(r.json.kind === 'changed'
        ? 'Saved. Your payouts now go to the new account, from three days after today. We emailed you about the change.'
        : 'Saved. We emailed you to confirm it. Payouts to it start three days from now.')
      return { ok: true }
    }
    if (r.status === 401 && !r.json.reauth) { window.location.assign('/referrals/login'); return { ok: false } }
    if (r.json.reauth) { setReauth(true); return { ok: false, reauth: true, message: (r.json.error as string) ?? null } }
    return { ok: false, errors: (r.json.errors as SaveOutcome['errors']) ?? null, message: (r.json.error as string) ?? null }
  }

  return (
    <>
      {a ? (
        <div className="ref-account">
          <span className="ref-account-mark" aria-hidden="true"><IconBank /></span>
          <span className="ref-account-main">Wise account ending {a.last4}</span>
          <span className="ref-account-sub">{a.holder} · {a.legalType === 'BUSINESS' ? "a business's account" : "a person's account"} · US dollars</span>
        </div>
      ) : !open && (
        <>
          {!embedded && <p className="ref-card-ask">Add your Wise account</p>}
          <p className="ref-card-lead">
            {waiting > 0 ? `You have ${usd(waiting)} waiting. ` : ''}We pay you every Monday into a Wise US-dollar account, free, and it arrives in seconds. No Wise account yet? Open one free at wise.com, then add US dollars.
          </p>
        </>
      )}
      {a?.onHold && a.holdUntil && (
        <p className="ref-note" role="status">For your safety, payouts to this account start {dayText(a.holdUntil.slice(0, 10), { weekday: true, todayYmd: view.today })}.</p>
      )}
      <p className="ref-status" role="status">{note ?? ''}</p>
      {open ? (
        fresh && !reauth ? (
          <PayoutAccountForm defaultHolder={a?.holder ?? view.me.name} changing={!!a} onSave={save} onCancel={close} values={form} />
        ) : (
          <>
            <p className="ref-note ref-note--plain">For your safety, sign in again before you change where you are paid. It takes a few seconds.</p>
            <div className="ref-actions ref-actions--stack">
              <button type="button" className="btn-primary ref-btn" onClick={signInAgain}>Sign in again</button>
              <button type="button" className="ref-text-btn" onClick={close}>Cancel</button>
            </div>
          </>
        )
      ) : (
        <div className="ref-actions ref-actions--stack">
          {a
            ? <button type="button" className="ref-pill ref-btn" onClick={start}>Change account</button>
            : <button type="button" className="btn-primary ref-btn" onClick={start}>Add your Wise account</button>}
        </div>
      )}
    </>
  )
}

/* ── How it works ────────────────────────────────────────────────────── */

function HowItWorks({ view, terms, example }: { view: ReferrerView; terms: TermsSection[]; example: ReferralExample }) {
  return (
    <section className="ref-card" aria-labelledby="ref-how-title" id="how">
      <div className="ref-card-head"><h2 className="ref-card-title" id="ref-how-title">How it works</h2></div>
      <div className="ref-card-body">
        <ol className="ref-how">
          <li>
            <span className="ref-how-n" aria-hidden="true">1</span>
            <p className="ref-how-t">Share your code</p>
            <p className="ref-how-d">With your guests, in your welcome book, on WhatsApp, or in a post. In a post, say that you earn from it, for example with #ad.</p>
          </li>
          <li>
            <span className="ref-how-n" aria-hidden="true">2</span>
            <p className="ref-how-t">They book and travel</p>
            <p className="ref-how-d">They type your code at checkout and save {view.me.discount}% on airport rides and tours.</p>
          </li>
          <li>
            <span className="ref-how-n" aria-hidden="true">3</span>
            <p className="ref-how-t">We pay you on Monday</p>
            <p className="ref-how-d">You earn {percentText(view.me.percent)} of what they pay. We pay every Monday for trips that have happened, free, into your Wise account.</p>
          </li>
        </ol>
        <Example example={example} />
        <details className="ref-details ref-after">
          <summary>The referral terms</summary>
          <TermsList terms={terms} />
        </details>
        <p className="ref-hint">Questions? Write to <a href="mailto:contact@mapltours.com">contact@mapltours.com</a>.</p>
      </div>
    </section>
  )
}
