'use client'

import { useEffect, useState } from 'react'
import Arrow from '@/components/ui/Arrow'

/**
 * Phones only (CSS hides it from 900px): a bar at the foot of the screen that
 * brings the town page's one action back once the button at the top has
 * scrolled away. It stays hidden while that button, the hotel list it leads to,
 * or the closing links are on screen, so it never doubles an action in view or
 * covers the end of the page, and until the observers have run, so a guest
 * without JavaScript never meets a bar that cannot react. Ported from the
 * Dominican Republic site (owner, Dec 12 2026). Styles: .town-bar.
 */
export default function TownStickyBar({ price, who }: { price: string; who: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const cta = document.getElementById('town-cta')
    const hotels = document.getElementById('hotels')
    const end = document.getElementById('town-others-h')
    if (!cta || !hotels || !end || typeof IntersectionObserver === 'undefined') return
    const seen = new Map<Element, boolean>([[cta, true], [hotels, false], [end, false]])
    // What sits under the fixed header is not on screen to the guest.
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting)
      setShow(!seen.get(cta) && !seen.get(hotels) && !seen.get(end))
    }, { rootMargin: `-${header + 24}px 0px 0px 0px` })
    io.observe(cta)
    io.observe(hotels)
    io.observe(end)
    return () => io.disconnect()
  }, [])

  return (
    <div className="town-bar" data-show={show ? 'true' : undefined} aria-hidden={show ? undefined : true}>
      {/* Short lines only: a long town name never fits beside the button. */}
      <p className="town-bar-text">
        <span className="town-bar-label">{price}</span>{' '}
        <span className="town-bar-fare">{who}</span>
      </p>
      <a href="#hotels" className="town-bar-cta" tabIndex={show ? undefined : -1}>
        Find your hotel
        <Arrow dir="down" />
      </a>
    </div>
  )
}
