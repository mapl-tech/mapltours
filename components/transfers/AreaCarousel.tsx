'use client'

/**
 * Where are you headed? (owner, Nov/Dec 2026: the area photos stay, redesigned
 * as a looping row built to sell). Each card shows the area's lowest round-trip
 * fare from a hotel open today and, on tap, opens the booking card's hotel box
 * on that area. Styles: the `.areas-` block in globals.css.
 *
 * The loop: the real list, plus a copy either side once the page is live (the
 * server renders one list, so nothing is said twice to a reader without JS or
 * a search engine). The copies are hidden from screen readers and the Tab key;
 * the scroll position is moved by exactly one list width when it leaves the
 * middle, which looks like nothing at all.
 *
 * It sits still until the guest presses Play, then drifts until they take over
 * (hover, focus and a resting finger pause it; a swipe, an arrow or a tap stops
 * it), never under reduced motion, and only while on screen.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import Arrow from '@/components/ui/Arrow'
import { useI18n } from '@/lib/i18n'
import { getTransferPrice, groupDestinationsByZone, reopensAhead, type TransferZone } from '@/lib/airport-transfers'
import { DESTINATIONS as DESTINATION_IMAGES } from '@/lib/images'

/**
 * Most booked first: on Dec 12 2026 paid rides ran Negril & Runaway Bay 9,
 * Falmouth 7, Montego Bay 3, Ocho Rios 3, Lucea side 1. `query` is what the
 * hotel box searches when a card is tapped.
 */
export const AREA_CARDS: { zone: TransferZone; query: string; image: string; mostBooked?: boolean }[] = [
  { zone: 'D', query: 'Negril', image: DESTINATION_IMAGES['Negril'], mostBooked: true },
  { zone: 'B', query: 'Falmouth', image: DESTINATION_IMAGES['Falmouth'] },
  { zone: 'A', query: 'Montego Bay', image: DESTINATION_IMAGES['Montego Bay'] },
  { zone: 'E', query: 'Ocho Rios', image: DESTINATION_IMAGES['Ocho Rios'] },
  { zone: 'C', query: 'Lucea', image: DESTINATION_IMAGES['Treasure Beach'] },
]

/** Pixels a second: slow enough to read a card as it passes. */
const DRIFT = 24

export default function AreaCarousel({ onPick }: { onPick: (query: string) => void }) {
  const { formatPrice } = useI18n()
  const zones = groupDestinationsByZone()
  const cards = AREA_CARDS.map((c) => {
    const g = zones.find((z) => z.zone.code === c.zone)!
    const open = g.items.filter((d) => !reopensAhead(d.reopens))
    const from = Math.min(...(open.length ? open : g.items).map((d) => getTransferPrice(d.id, 'round_trip') as number))
    return { ...c, label: g.zone.label, drive: g.zone.duration, from }
  })

  const sectionRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const homeRef = useRef(0)
  const widthRef = useRef(0)
  const touchRef = useRef(0)
  const focusRef = useRef(false)
  const frameRef = useRef(0)
  /** Where an arrow's scroll is heading, until the row comes to rest. */
  const aimRef = useRef<number | null>(null)
  const [looping, setLooping] = useState(false)
  // Still until the guest presses Play (owner, Dec 12 2026).
  const [stopped, setStopped] = useState(true)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [touching, setTouching] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [near, setNear] = useState(false)
  const [reduced, setReduced] = useState(true)

  useEffect(() => {
    setLooping(true)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const read = () => setReduced(mq.matches)
    read()
    mq.addEventListener?.('change', read)
    return () => mq.removeEventListener?.('change', read)
  }, [])

  // All five photos together as the row comes near, not one by one as each
  // slides into view: the browser does not look ahead inside a sideways row,
  // so a card arrived dark and filled in a moment later.
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  /** Where the real list starts, and how wide one list is. */
  const measure = () => {
    const track = trackRef.current
    const lists = track?.querySelectorAll<HTMLElement>('.areas-set')
    if (!track || !lists || lists.length < 3) return
    widthRef.current = lists[1].offsetLeft - lists[0].offsetLeft
    homeRef.current = lists[1].offsetLeft - parseFloat(getComputedStyle(track).paddingLeft || '0')
  }

  useLayoutEffect(() => {
    if (!looping) return
    measure()
    if (trackRef.current) trackRef.current.scrollLeft = homeRef.current
    // Only a change of width moves the cards. A phone fires "resize" whenever
    // its address bar slides away, and that must not send the row back to the start.
    let width = trackRef.current?.clientWidth
    const onResize = () => {
      const el = trackRef.current
      if (!el || el.clientWidth === width) return
      width = el.clientWidth
      measure()
      el.scrollLeft = homeRef.current
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [looping])

  /**
   * One list over looks exactly the same, so the row is moved back only once
   * the view has left the real list altogether: a card that focus or a screen
   * reader has just brought on screen is never taken away again.
   */
  const wrap = (x: number) => {
    const W = widthRef.current
    if (!W) return x
    if (x >= homeRef.current + W) return x - W
    if (x + (trackRef.current?.clientWidth ?? 0) <= homeRef.current) return x + W
    return x
  }

  useEffect(() => {
    const track = trackRef.current
    if (!track || !looping) return
    let timer = 0
    const settle = () => {
      window.clearTimeout(timer)
      // After a swipe or an arrow, once it has stopped moving.
      timer = window.setTimeout(() => {
        aimRef.current = null
        // While a card holds focus the browser has put it on screen: moving it
        // a list away would take it off again.
        if (focusRef.current) return
        const x = wrap(track.scrollLeft)
        if (x !== track.scrollLeft) track.scrollLeft = x
      }, 140)
    }
    track.addEventListener('scroll', settle, { passive: true })
    return () => { window.clearTimeout(timer); track.removeEventListener('scroll', settle) }
  }, [looping])

  useEffect(() => {
    const track = trackRef.current
    if (!track || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.3 })
    io.observe(track)
    return () => io.disconnect()
  }, [])

  const drifting = looping && onScreen && !reduced && !stopped && !hover && !focus && !touching

  useEffect(() => {
    const track = trackRef.current
    if (!track || !drifting) return
    aimRef.current = null
    let last = 0
    let x = track.scrollLeft
    let applied = track.scrollLeft
    const step = (t: number) => {
      // Something else moved the row (a trackpad, a screen reader, find in
      // page): it is theirs now. Writing on would drag it straight back.
      if (Math.abs(track.scrollLeft - applied) > 2) { setStopped(true); return }
      const dt = last ? Math.min(64, t - last) : 0
      last = t
      x = wrap(x + (DRIFT * dt) / 1000)
      track.scrollLeft = x
      applied = track.scrollLeft
      frameRef.current = requestAnimationFrame(step)
    }
    frameRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameRef.current)
  }, [drifting])

  const nudge = (dir: 1 | -1) => {
    const track = trackRef.current
    const card = track?.querySelector<HTMLElement>('.areas-set li')
    if (!track || !card) return
    // A drift frame already queued must not write over the arrow's own scroll.
    cancelAnimationFrame(frameRef.current)
    setStopped(true)
    const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || '0')
    const home = homeRef.current
    const W = widthRef.current
    let x = track.scrollLeft
    // Cards land square, counted from where the last arrow is still heading so
    // quick taps each count.
    let target = home + (Math.round(((aimRef.current ?? x) - home) / step) + dir) * step
    // Keep the landing inside the real list; the row moves with it by a whole
    // list, which looks the same.
    if (W && target >= home + W - step / 2) { target -= W; x -= W }
    else if (W && target < home - step / 2) { target += W; x += W }
    aimRef.current = target
    track.scrollLeft = x
    track.scrollTo({ left: target, behavior: reduced ? 'auto' : 'smooth' })
  }

  /** A finger lifted: if it moved the row, the guest has taken over. */
  const touchEnd = () => {
    setTouching(false)
    if (Math.abs((trackRef.current?.scrollLeft ?? 0) - touchRef.current) > 8) setStopped(true)
  }

  const list = (copy: boolean) => (
    <ul className="areas-set" aria-hidden={copy || undefined}>
      {cards.map((c) => (
        <li key={c.zone}>
          <button
            type="button"
            className="areas-card"
            tabIndex={copy ? -1 : undefined}
            // A click on a repeat still works, but never leaves focus inside
            // the part screen readers are told to skip.
            onMouseDown={copy ? (e) => e.preventDefault() : undefined}
            onClick={() => { setStopped(true); onPick(c.query) }}
          >
            <span className="areas-photo">
              {near ? <Image src={c.image} alt="" fill sizes="(max-width: 767px) 80vw, 320px" loading="eager" style={{ objectFit: 'cover' }} /> : null}
            </span>
            <span className="areas-shade" aria-hidden="true" />
            {c.mostBooked ? <span className="areas-badge">Most booked</span> : null}
            <span className="areas-info">
              <span className="areas-name">{c.label}</span>
              <span className="areas-drive">{c.drive}</span>
              <span className="areas-price">
                <span>From</span> <strong>{formatPrice(c.from)}</strong> <span>round trip</span>
              </span>
              <span className="areas-go">Find my hotel<Arrow /></span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <section ref={sectionRef} className="xfer-areas areas" aria-labelledby="areas-title" aria-roledescription="carousel">
      <div className="container areas-head" style={{ maxWidth: 1180 }}>
        <div>
          <p className="areas-kicker">Flat fares from MBJ</p>
          <h2 id="areas-title" className="areas-title">
            Where are you <em>headed?</em>
          </h2>
          <p className="areas-sub">One price per vehicle for up to four. Tap your area to see your hotel’s fare.</p>
        </div>
        <div className="areas-controls">
          {/* Nothing moves under reduced motion, so CSS takes this button away. */}
          <button type="button" className="areas-btn areas-pause" onClick={() => setStopped((s) => !s)} aria-label={stopped ? 'Move the photos' : 'Pause the moving photos'}>
            {stopped ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
          </button>
          <button type="button" className="areas-btn" onClick={() => nudge(-1)} aria-label="Previous area">
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button type="button" className="areas-btn" onClick={() => nudge(1)} aria-label="Next area">
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>
      </div>
      <div
        ref={trackRef}
        className="areas-track"
        data-stopped={stopped || undefined}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(true) }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(false) }}
        onTouchStart={() => { touchRef.current = trackRef.current?.scrollLeft ?? 0; aimRef.current = null; setTouching(true) }}
        onTouchEnd={touchEnd}
        onTouchCancel={touchEnd}
        // Sideways wheel or trackpad only: scrolling the page over the row is not taking it over.
        onWheel={(e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { aimRef.current = null; setStopped(true) } }}
        onFocus={() => { focusRef.current = true; setFocus(true) }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { focusRef.current = false; setFocus(false) } }}
      >
        {looping ? list(true) : null}
        {list(false)}
        {looping ? list(true) : null}
      </div>
      <p className="container areas-foot" style={{ maxWidth: 1180 }}>
        Somewhere else, or 8 or more? <Link href="/contact">Request a custom quote</Link>
      </p>
    </section>
  )
}
