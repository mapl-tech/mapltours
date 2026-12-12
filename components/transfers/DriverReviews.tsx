'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import Arrow from '@/components/ui/Arrow'
import { OWN_RATING, TRANSFER_CARD_QUOTE, TRANSFER_REVIEWS, type TransferReview } from '@/lib/airport-transfers-content'

/**
 * Proof beside the booking decision (owner, Dec 12 2026): one line under the
 * Book button, and right below the card a dark band of reviews to page
 * through, as on the Dominican Republic site, in this site's black, gold and
 * green. The words and the rules for them live in
 * lib/airport-transfers-content. Styles: the `.drv-` block in globals.css.
 * The line under Book is where Collin is introduced as leading our drivers;
 * the quotes name him.
 *
 *   - Our own Google rating between laurels, said in words to a screen reader.
 *   - Nothing moves on its own: the arrows move one card and wrap from the last
 *     to the first, a swipe or the keyboard scrolls, and the count is spoken
 *     after a move.
 *   - A review runs to five lines; where the browser finds more (measured),
 *     "Read more" opens that one card, and it closes once scrolled away.
 *   - The band ends on the page's own booking action, except on phones, where
 *     the sticky bar already offers it (CSS, by page: .drv on the transfer
 *     pages, .drv--town on the town pages).
 */

/** One short quote under the page's main button, where the decision is made. */
export function DriverQuoteLine({ className = '' }: { className?: string }) {
  return (
    <figure className={`drv-line ${className}`.trim()}>
      <blockquote>
        <p>“{TRANSFER_CARD_QUOTE.quote}”</p>
      </blockquote>
      <figcaption>
        <strong>{TRANSFER_CARD_QUOTE.name}</strong> {TRANSFER_CARD_QUOTE.note}
      </figcaption>
    </figure>
  )
}

/** The quote exactly as written, with its selling words set heavier so a scan lands on them. */
function Words({ quote, emphasis }: TransferReview) {
  const at = emphasis ? quote.indexOf(emphasis) : -1
  if (!emphasis || at < 0) return <>{quote}</>
  return <>{quote.slice(0, at)}<strong>{emphasis}</strong>{quote.slice(at + emphasis.length)}</>
}

const Star = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path fill="currentColor" d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.5L12 16.9l-5.8 3.3 1.4-6.5-4.9-4.4 6.5-.7z" />
  </svg>
)

/* A laurel branch: a stem curving up and out, leaves in pairs along it, each
   turned from the stem's own tangent (length, half-width, x, y, turn). The
   right branch is its mirror. */
const LEAVES: [number, number, number, number, number][] = [
  [17, 3.5, 30.1, 84.66, -89.83], [13, 2.9, 30.1, 84.66, 4.17],
  [15.98, 3.29, 23.52, 73.91, -80.94], [12.22, 2.73, 23.52, 73.91, 13.06],
  [14.96, 3.08, 18.9, 62.62, -71.46], [11.44, 2.55, 18.9, 62.62, 22.54],
  [13.94, 2.87, 16.24, 50.77, -61.89], [10.66, 2.38, 16.24, 50.77, 32.11],
  [12.92, 2.66, 15.54, 38.38, -52.73], [9.88, 2.2, 15.54, 38.38, 41.27],
  [11.9, 2.45, 16.8, 25.44, -44.38], [9.1, 2.03, 16.8, 25.44, 49.62],
  [14, 3.2, 22, 10, 19.8],
]
const n2 = (v: number) => Math.round(v * 100) / 100
const leaf = (l: number, w: number) =>
  `M0 0C${w} ${n2(-l * 0.3)} ${w} ${n2(-l * 0.75)} 0 ${-l}C${-w} ${n2(-l * 0.75)} ${-w} ${n2(-l * 0.3)} 0 0Z`

function Laurel({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={`drv-laurel drv-laurel--${side}`} viewBox="0 0 44 96" aria-hidden="true" focusable="false">
      <path d="M36 92Q4 56 22 6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <g fill="currentColor">
        {LEAVES.map(([l, w, x, y, turn]) => (
          <path key={`${x} ${y} ${turn}`} d={leaf(l, w)} transform={`translate(${x} ${y}) rotate(${turn})`} />
        ))}
      </g>
    </svg>
  )
}

const QuoteMark = () => (
  <svg className="drv-mark" viewBox="0 0 40 30" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M0 30V18.5C0 8.6 5.2 2.4 15.2 0l1.7 4.4C11.7 6.1 9 9.3 8.6 14H17v16H0zm23 0V18.5C23 8.6 28.2 2.4 38.2 0l1.7 4.4c-5.2 1.7-7.9 4.9-8.3 9.6H40v16H23z"
    />
  </svg>
)

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={dir === 'left' ? 'm14.5 6-6 6 6 6' : 'm9.5 6 6 6-6 6'} />
  </svg>
)

function Card({ r, id, cut, open, onToggle }: { r: TransferReview; id: string; cut: boolean; open: boolean; onToggle: () => void }) {
  return (
    <li className="drv-card" data-open={open ? 'true' : undefined}>
      <figure className="drv-figure">
        <QuoteMark />
        <div className="drv-body">
          <blockquote className="drv-quote">
            <p id={id}><Words {...r} /></p>
          </blockquote>
          {cut || open ? (
            <button type="button" className="drv-more" aria-expanded={open} aria-controls={id} onClick={onToggle}>
              {open ? 'Show less' : 'Read more'}
              <span className="visually-hidden"> of {r.name}&rsquo;s review</span>
            </button>
          ) : null}
        </div>
        <figcaption className="drv-who">
          <span className="drv-avatar" aria-hidden="true">{r.name.charAt(0)}</span>
          <span className="drv-id">
            <strong className="drv-name">{r.name}</strong>
            <span className="drv-src">Google review</span>
          </span>
        </figcaption>
      </figure>
    </li>
  )
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Before paint in the browser, a plain effect on the server (where there is nothing to measure).
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

const N = TRANSFER_REVIEWS.length

/** One card's width and the gap after it, read from the page: the rail's widths are CSS's, never typed here. */
function geometry(el: HTMLUListElement) {
  const card = el.firstElementChild as HTMLElement | null
  const cs = getComputedStyle(el)
  const gap = parseFloat(cs.columnGap) || 0
  const room = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
  const step = card ? card.offsetWidth + gap : 1
  return { step, shown: Math.max(1, Math.min(N, Math.floor((room + gap + 1) / step))), max: el.scrollWidth - el.clientWidth }
}

/** The page's own next step: a click on the transfer pages, a link on a page built on the server. */
export interface ReviewAction {
  label: string
  onClick?: () => void
  href?: string
  arrow?: 'up' | 'right'
  /** One line under the button. */
  note?: string
}

/**
 * `action` is the page's own next step, kept beside the proof: the same Book
 * button as the card once a fare is showing, else the way back to pick a hotel.
 */
export default function DriverReviews({ action, className = '' }: { action?: ReviewAction; className?: string }) {
  const railId = useId()
  const railRef = useRef<HTMLUListElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLSpanElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const frame = useRef<number | undefined>(undefined)
  // Which cards are in view: the first, and how many fit. Until measured, the first card alone.
  const [view, setView] = useState({ first: 0, shown: 1 })
  const [spoken, setSpoken] = useState('')
  // Which reviews run past their five lines at this width (measured), and which the guest has opened.
  const [cut, setCut] = useState<boolean[]>([])
  const [open, setOpen] = useState<boolean[]>([])

  const paintThumb = useCallback(() => {
    const el = railRef.current
    const thumb = thumbRef.current
    if (!el || !thumb || !el.scrollWidth) return
    thumb.style.width = `${Math.min(1, el.clientWidth / el.scrollWidth) * 100}%`
    thumb.style.transform = `translateX(${(el.scrollLeft / el.clientWidth) * 100}%)`
  }, [])

  /**
   * Every closed card takes the height of the tallest closed one, and an open
   * card grows on its own. Until this runs the row stretches, which gives the
   * closed cards the same height, so nothing moves when it does. On a desktop
   * the arrows stay level with the middle of the closed cards when one opens.
   */
  const sizeRow = useCallback(() => {
    const stage = stageRef.current
    const el = railRef.current
    if (!stage || !el) return
    // Measured as if every card were closed (an open one is closed for the
    // reading and opened again before anything paints).
    const opened = Array.from(el.querySelectorAll<HTMLElement>('.drv-card[data-open]'))
    opened.forEach((card) => card.removeAttribute('data-open'))
    stage.style.setProperty('--drv-row', 'auto')
    stage.dataset.sized = 'true'
    let row = 0
    for (const card of Array.from(el.children) as HTMLElement[]) row = Math.max(row, card.offsetHeight)
    opened.forEach((card) => card.setAttribute('data-open', 'true'))
    stage.style.setProperty('--drv-row', `${row}px`)
    const arrow = stage.querySelector<HTMLElement>('.drv-arrow')
    const top = parseFloat(getComputedStyle(el).paddingTop) || 0
    if (arrow) stage.style.setProperty('--drv-arrow-top', `${Math.round(top + row / 2 - arrow.offsetHeight / 2)}px`)
  }, [])

  const measure = useCallback((speak: boolean) => {
    const el = railRef.current
    if (!el) return
    const { step, shown, max } = geometry(el)
    const first = el.scrollLeft >= max - 2 ? N - shown : Math.max(0, Math.min(N - shown, Math.round(el.scrollLeft / step)))
    setView((v) => (v.first === first && v.shown === shown ? v : { first, shown }))
    if (speak) {
      setSpoken(shown === 1 ? `Review ${first + 1} of ${N}` : `Reviews ${first + 1} to ${first + shown} of ${N}`)
      // A review opened and then scrolled out of view closes, so the row is back to one height.
      setOpen((o) => (o.some((v, i) => v && (i < first || i >= first + shown)) ? o.map((v, i) => v && i >= first && i < first + shown) : o))
    }
    // A closed review is cut where its words run past the clamp; an open one keeps its button.
    const quotes = Array.from(el.querySelectorAll<HTMLParagraphElement>('.drv-quote p'))
    setCut((was) => {
      const now = quotes.map((q, i) => (q.closest('[data-open]') ? (was[i] ?? true) : q.scrollHeight > q.clientHeight + 1))
      return now.length === was.length && now.every((v, i) => v === was[i]) ? was : now
    })
    paintThumb()
  }, [paintThumb])

  useEffect(() => {
    const el = railRef.current
    if (!el) return
    const all = () => {
      measure(false)
      sizeRow()
    }
    all()
    // The line count depends on the font as well as the width: measure again once the webfont is in.
    document.fonts?.ready.then(all)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(all)
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      window.clearTimeout(settle.current)
      if (frame.current) cancelAnimationFrame(frame.current)
    }
  }, [measure, sizeRow])

  // A card that opens, closes or gains its "Read more" changes its height: size the row again before it paints.
  useBeforePaint(() => {
    sizeRow()
  }, [cut, open, sizeRow])

  // The line follows the rail as it moves; the count, and what a screen reader hears, once it comes to rest.
  const onScroll = () => {
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(paintThumb)
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => measure(true), 140)
  }

  /** One card on or back; from the last card on to the first, and back again, so the reviews never run out. */
  const go = (dir: 1 | -1) => {
    const el = railRef.current
    if (!el) return
    const { step, max } = geometry(el)
    const wrap = dir > 0 ? el.scrollLeft >= max - 2 : el.scrollLeft <= 2
    if (wrap) {
      const to = dir > 0 ? 0 : max
      if (reducedMotion()) {
        el.scrollTo({ left: to })
        return
      }
      // A fade across the jump, not a sprint back past every card.
      el.dataset.wrap = 'true'
      window.setTimeout(() => {
        el.scrollTo({ left: to })
        delete el.dataset.wrap
      }, 170)
      return
    }
    const index = Math.round(el.scrollLeft / step) + dir
    el.scrollTo({ left: Math.max(0, Math.min(max, index * step)), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  if (N === 0) return null
  const { first, shown } = view
  const count = shown === 1 ? `${first + 1} / ${N}` : `${first + 1}–${first + shown} / ${N}`

  return (
    <section className={`xfer-proof drv ${className}`.trim()} aria-labelledby="drv-title">
      <div className="container drv-inner">
        <header className="drv-head">
          <p className="drv-eyebrow">Guest reviews</p>
          <h2 id="drv-title" className="drv-title">
            Customers highly <span className="drv-accent">recommend</span> us.
          </h2>
          <p className="drv-rating">
            {/* The score between its laurels, boxed so the line under it never pushes them apart. */}
            <span className="drv-seal">
              <Laurel side="left" />
              <span className="drv-score">
                <span aria-hidden="true">{OWN_RATING.score}/{OWN_RATING.score}</span>
                <span className="visually-hidden">{OWN_RATING.score} out of {OWN_RATING.score}</span>
              </span>
              <span className="drv-stars" aria-hidden="true">
                {Array.from({ length: OWN_RATING.score }, (_, i) => <Star key={i} />)}
              </span>
              <Laurel side="right" />
            </span>{' '}
            <span className="drv-rating-text">on Google</span>
          </p>
        </header>

        <div className="drv-stage" ref={stageRef}>
          <button type="button" className="drv-arrow drv-arrow--prev" aria-label="Previous reviews" aria-controls={railId} onClick={() => go(-1)}>
            <Chevron dir="left" />
          </button>
          {/* Focusable and named, so the keyboard can scroll it as a swipe does. */}
          <ul id={railId} ref={railRef} className="drv-rail" tabIndex={0} aria-label="Google reviews" onScroll={onScroll}>
            {TRANSFER_REVIEWS.map((r, i) => (
              <Card
                key={r.name}
                r={r}
                id={`${railId}-${i}`}
                cut={Boolean(cut[i])}
                open={Boolean(open[i])}
                onToggle={() => setOpen((o) => { const next = [...o]; next[i] = !o[i]; return next })}
              />
            ))}
          </ul>
          <button type="button" className="drv-arrow drv-arrow--next" aria-label="Next reviews" aria-controls={railId} onClick={() => go(1)}>
            <Chevron dir="right" />
          </button>
          <div className="drv-ctrl">
            <span className="drv-track" aria-hidden="true"><span ref={thumbRef} className="drv-thumb" /></span>
            <p className="drv-count" aria-hidden="true">{count}</p>
          </div>
        </div>
        {/* What a screen reader hears after a move: empty until the guest moves the reviews. */}
        <p className="visually-hidden" aria-live="polite" aria-atomic="true">{spoken}</p>

        {action ? (
          <div className="drv-action">
            {action.href ? (
              <a className="drv-back" href={action.href}>
                {action.label}
                <Arrow dir={action.arrow ?? 'right'} />
              </a>
            ) : (
              <button type="button" className="drv-back" onClick={action.onClick}>
                {action.label}
                <Arrow dir={action.arrow ?? 'right'} />
              </button>
            )}
            <p className="drv-note">{action.note ?? 'Flat fare, met at arrivals with a name sign.'}</p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
