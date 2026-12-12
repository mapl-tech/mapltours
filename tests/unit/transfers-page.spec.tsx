/**
 * The transfers page after the Dec 12 2026 pass (owner: "Is the Jamaica
 * transfers page too long", then "maybe redesign the section to use infinite
 * scroll ... We need to focus on Conversion"): the area photos as a looping
 * row, the repeated boxes gone, the route guide folded and its claims checked
 * against the rate card.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import AreaCarousel, { AREA_CARDS } from '../../components/transfers/AreaCarousel'
import {
  DESTINATIONS,
  getTransferPrice,
  groupDestinationsByZone,
  reopensAhead,
  searchDestinations,
  areaFromPrice,
} from '../../lib/airport-transfers'

const NOW = new Date('2026-12-12T17:00:00Z')
const open = (d: { reopens?: string | null }) => !reopensAhead(d.reopens, NOW)
const html = renderToStaticMarkup(<AreaCarousel onPick={() => {}} />)
const view = readFileSync('components/transfers/TransfersView.tsx', 'utf8')

describe('where are you headed', () => {
  test('one list from the server (no copies for a reader or a crawler), most booked first', () => {
    const labels = Array.from(html.matchAll(/<span class="areas-name">([^<]+)<\/span>/g), (m) => m[1].replace(/&amp;/g, '&'))
    expect(labels).toEqual(['Negril & Runaway Bay', 'Falmouth', 'Montego Bay & Rose Hall', 'Ocho Rios & South Coast', 'Trelawny, Hanover & Lucea'])
    expect(html.match(/Most booked/g)).toHaveLength(1)
    expect(html.indexOf('Most booked')).toBeLessThan(html.indexOf('Falmouth'))
  })

  test('each "from" is the lowest round trip to a hotel open now', () => {
    const shown = Array.from(html.matchAll(/<strong>\$(\d+)(?:\.00)?<\/strong>/g), (m) => Number(m[1]))
    const want = AREA_CARDS.map((c) => {
      const items = groupDestinationsByZone().find((g) => g.zone.code === c.zone)!.items
      return Math.min(...items.filter(open).map((d) => getTransferPrice(d.id, 'round_trip') as number))
    })
    expect(shown).toEqual(want)
  })

  test('each card opens the hotel box on hotels of its own area', () => {
    for (const c of AREA_CARDS) {
      const results = searchDestinations(c.query)
      const inZone = results.filter((d) => d.zone === c.zone).length
      expect(results.length, c.query).toBeGreaterThan(0)
      expect(inZone / results.length, c.query).toBeGreaterThan(0.7)
    }
    expect(view).toContain('<AreaCarousel onPick={browseArea} />')
    expect(view).toContain("browse={pickupOffer === 'hotels' ? browse : null}")
    expect(view).toContain("browse={dropoffOffer === 'hotels' ? browse : null}")
  })

  test('it loads still, offering Play and the two arrows, and nothing moves under reduced motion', () => {
    expect(html).toContain('aria-label="Move the photos"')
    expect(html).not.toContain('Pause the moving photos')
    expect(html).toContain('aria-label="Previous area"')
    expect(html).toContain('aria-label="Next area"')
    const src = readFileSync('components/transfers/AreaCarousel.tsx', 'utf8')
    expect(src).toContain("window.matchMedia('(prefers-reduced-motion: reduce)')")
    expect(src).toMatch(/const drifting = [^\n]*!reduced[^\n]*!stopped/)
  })
})

describe('the page', () => {
  test('the repeated boxes are gone and the route guide is folded, one row per route', () => {
    expect(view).not.toMatch(/xfer-zones-section|xfer-review-stats|StatBlock/)
    expect(view).toContain('<details id={id} className="xfer-route-fold">')
    expect(view.match(/<RouteSection\n/g)).toHaveLength(4)
    expect(readFileSync('app/globals.css', 'utf8')).toMatch(/\.xfer-page > \.xfer-areas \{ order: 6; \}/)
  })

  test('the claims checked on Dec 12 2026 stay right', () => {
    // The Montego Bay–Ocho Rios road has no toll; Bahia Principe is ~38 minutes from Sandals Ochi, not 20.
    expect(view).not.toMatch(/toll highway|Bahia Principe|cheapest fare we quote|Hilton Rose Hall|most-overpriced/)
    expect(view).toContain("price={zoneFromPrice('A', 'round_trip')}")
  })

  test('"our lowest fares" for Montego Bay and Rose Hall is what most guests there pay', () => {
    const usual = (zone: string) => {
      const counts = new Map<number, number>()
      for (const d of DESTINATIONS.filter((x) => x.zone === zone && open(x))) {
        const p = getTransferPrice(d.id, 'round_trip') as number
        counts.set(p, (counts.get(p) ?? 0) + 1)
      }
      return Array.from(counts).sort((a, b) => b[1] - a[1])[0][0]
    }
    for (const zone of ['B', 'C', 'D', 'E']) expect(usual('A'), zone).toBeLessThan(usual(zone))
    // Most of the area pays one fare, near the airport or not.
    expect(view).not.toContain('nearest the airport cost the least')
  })

  test('the taxi comparison is a table: our checkout fare beside each estimate, both in the guest’s currency', () => {
    const rows = Array.from(view.matchAll(/destinationId: '([a-z0-9-]+)', area: '([^']+)', hotel: '([^']+)', taxi: \[(\d+), (\d+)\]/g))
    expect(rows.map((r) => r[2])).toEqual(['Negril', 'Ocho Rios', 'Rose Hall'])
    for (const [, id, , , lo, hi] of rows) {
      expect(getTransferPrice(id, 'round_trip'), id).not.toBeNull()
      expect(Number(lo)).toBeLessThan(Number(hi))
    }
    expect(view).toContain('<th scope="col">Our fare</th>')
    expect(view).toContain('<th scope="col">Airport taxi*</th>')
    expect(view).toContain("<tr key={r.destinationId} onClick={() => selectRoute(r.destinationId)}>")
    expect(view).toContain('{formatPrice(r.taxi[0])}–<wbr />{formatPrice(r.taxi[1])}')
    expect(view).toContain('*Taxi ranges are indicative')
  })

  test('no hotel the page features is closed', () => {
    const ids = new Set<string>()
    for (const m of Array.from(view.matchAll(/getTransferPrice\('([a-z0-9-]+)'/g))) ids.add(m[1])
    for (const m of Array.from(view.matchAll(/destinationId: '([a-z0-9-]+)'/g))) ids.add(m[1])
    expect(ids.size).toBeGreaterThanOrEqual(5)
    for (const id of Array.from(ids)) {
      const d = DESTINATIONS.find((x) => x.id === id)
      expect(d, id).toBeTruthy()
      expect(reopensAhead(d!.reopens, NOW), id).toBeNull()
    }
  })

  test('"From $X to Rose Hall" is a fare a guest can book now', () => {
    expect(areaFromPrice('Rose Hall', 'one_way', NOW)).toBe(49)
    // Once the closed hotels reopen, their fares set it again.
    expect(areaFromPrice('Rose Hall', 'one_way', new Date('2028-01-02T12:00:00Z'))).toBe(37)
  })
})
