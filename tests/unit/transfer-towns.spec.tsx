import { describe, test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { isNotFoundError } from 'next/dist/client/components/not-found'
import { DESTINATIONS, ZONES, getTransferPrice, type TransferZone } from '../../lib/airport-transfers'
import { TRANSFER_FAQS } from '../../lib/airport-transfers-content'
import { ADMIN_CHARGE_RATE, CANCELLATION_WINDOW_HOURS } from '../../lib/refund-pricing'
import { zoneOfDestination } from '../../lib/tour-zone-of'
import {
  TRANSFER_TOWNS,
  TOWN_GENERAL_FAQS,
  faqsFor,
  fareWords,
  townBySlug,
  townDrive,
  townFares,
  townHotels,
  townLinks,
  townOf,
  townParishes,
  townPath,
  townUsualFare,
  shortHotelName,
  zoneDrive,
} from '../../lib/transfer-towns'
import { hotelIntroFor } from '../../lib/hotel-intro'
import { matchHotels, searchText } from '../../components/transfers/TownHotelList'
import { HotelDetails } from '../../components/transfers/HotelIntro'
import HotelDirectory from '../../components/transfers/HotelDirectory'
import sitemap from '../../app/sitemap'
import TownTransferPage, { generateMetadata, generateStaticParams, dynamicParams } from '../../app/transfers/to/[town]/page'

const { seen } = vi.hoisted(() => ({ seen: [] as Array<Record<string, unknown>> }))
vi.mock('@/components/transfers/TransfersView', () => ({
  default: (props: Record<string, unknown>) => {
    seen.push(props)
    return null
  },
}))
import TransfersPage from '../../app/transfers/page'

/**
 * The town pages (/transfers/to/<town>, Dec 8 2026): every figure is the rate card's, every hotel is on exactly one
 * town's page (or deliberately on none), and the page says nothing it was not handed.
 */

const ZONE_KEYS = Object.keys(ZONES) as TransferZone[]
const strip = (html: string) => html
  .replace(/<script[\s\S]*?<\/script>/g, '')
  // Bold words inside a quote sit flush against their punctuation on the page.
  .replace(/<\/?strong>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')

describe('which hotels a town holds', () => {
  test('every rate-card hotel is in one town, except the two east of Ocho Rios', () => {
    const none = DESTINATIONS.filter((d) => !townOf(d)).map((d) => d.id).sort()
    // A new hotel must be placed on purpose: one landing here fails this test until it is.
    expect(none).toEqual(['goldeneye-oracabessa', 'st-mary-other'])
    const total = TRANSFER_TOWNS.reduce((n, t) => n + townHotels(t).length, 0)
    expect(total + none.length).toBe(DESTINATIONS.length)
  })

  test('a town is the pickup area checkout and the tour prices already use (the south coast aside)', () => {
    for (const d of DESTINATIONS) {
      const town = townOf(d)
      if (!town) continue
      if (town.area === 'south_coast') {
        expect(zoneOfDestination(d), d.id).toBeNull()
        expect(d.zone, d.id).toBe('E')
        expect(['St. Elizabeth', 'Westmoreland'], d.id).toContain(d.parish)
      } else {
        expect(zoneOfDestination(d), d.id).toBe(town.area)
      }
    }
  })

  test('each town has named hotels and exactly one "Other hotel or villa" row, which comes last', () => {
    for (const t of TRANSFER_TOWNS) {
      const hotels = townHotels(t)
      const others = hotels.filter((h) => h.other)
      expect(others, t.slug).toHaveLength(1)
      expect(hotels.at(-1)?.other, t.slug).toBe(true)
      const named = hotels.filter((h) => !h.other).map((h) => h.name)
      expect(named.length, t.slug).toBeGreaterThan(0)
      expect(named, t.slug).toEqual([...named].sort((a, b) => a.localeCompare(b, 'en')))
    }
  })

  test('slugs are unique, lower case, and resolve only exactly', () => {
    expect(new Set(TRANSFER_TOWNS.map((t) => t.slug)).size).toBe(TRANSFER_TOWNS.length)
    for (const t of TRANSFER_TOWNS) {
      expect(t.slug).toMatch(/^[a-z0-9-]+$/)
      expect(townBySlug(t.slug)).toBe(t)
      expect(townBySlug(t.slug.toUpperCase())).toBeUndefined()
    }
    expect(townBySlug('kingston')).toBeUndefined()
  })

  test('parishes are the hotels\' own', () => {
    for (const t of TRANSFER_TOWNS) {
      const own = new Set(DESTINATIONS.filter((d) => townOf(d)?.slug === t.slug).map((d) => d.parish))
      expect(new Set(townParishes(t)), t.slug).toEqual(own)
    }
  })
})

describe('fares and drives come from the rate card', () => {
  test('each row is exactly what checkout charges', () => {
    for (const t of TRANSFER_TOWNS) {
      for (const h of townHotels(t)) {
        expect(h.oneWayUsd, h.id).toBe(getTransferPrice(h.id, 'one_way'))
        expect(h.roundTripUsd, h.id).toBe(getTransferPrice(h.id, 'round_trip'))
      }
    }
  })

  test('a town\'s range is its lowest and highest fare', () => {
    for (const t of TRANSFER_TOWNS) {
      const hotels = townHotels(t)
      const f = townFares(t)
      expect(f.oneWay).toEqual({ min: Math.min(...hotels.map((h) => h.oneWayUsd)), max: Math.max(...hotels.map((h) => h.oneWayUsd)) })
      expect(f.roundTrip).toEqual({ min: Math.min(...hotels.map((h) => h.roundTripUsd)), max: Math.max(...hotels.map((h) => h.roundTripUsd)) })
    }
    expect(fareWords({ min: 108, max: 108 })).toBe('$108')
    expect(fareWords({ min: 72, max: 90 })).toBe('$72 to $90')
  })

  test('a zone\'s drive is the range the rate card prints, its top the one the pickup lead uses', () => {
    for (const z of ZONE_KEYS) {
      const d = zoneDrive(z)
      expect(d.max, z).toBe(ZONES[z].driveMaxMin)
      if (d.min == null) expect(ZONES[z].duration, z).toBe(`Under ${d.max} min from MBJ`)
      else expect(ZONES[z].duration, z).toBe(`${d.min}–${d.max} min from MBJ`)
    }
  })

  test('a town\'s drive reaches its farthest hotel, and says so when that is past most of them', () => {
    for (const t of TRANSFER_TOWNS) {
      const zones = Array.from(new Set(DESTINATIONS.filter((d) => townOf(d)?.slug === t.slug).map((d) => d.zone)))
      const drive = townDrive(t)
      expect(drive.max, t.slug).toBe(Math.max(...zones.map((z) => ZONES[z].driveMaxMin)))
      expect(drive.words, t.slug).toContain(`${drive.max} minutes`)
    }
    expect(townDrive(townBySlug('negril')!).words).toBe('about 75 to 90 minutes')
    expect(townDrive(townBySlug('montego-bay')!).words).toBe('under 20 minutes to most hotels, up to 60 minutes to the farthest')
  })
})

describe('the hotel search', () => {
  const rows = townHotels(townBySlug('falmouth')!)

  test('ignores case, accents and punctuation, and keeps the "Other" row', () => {
    expect(searchText('Meliá  Braco & Co.')).toBe('melia braco and co')
    const found = matchHotels(rows, 'melia')
    expect(found.filter((h) => !h.other).map((h) => h.id)).toEqual(['melia-braco-village'])
    expect(found.at(-1)?.other).toBe(true)
  })

  test('every word must match; nothing found leaves only the "Other" row', () => {
    expect(matchHotels(rows, 'royalton hideaway').filter((h) => !h.other)).toHaveLength(1)
    expect(matchHotels(rows, 'zzzz').map((h) => h.other)).toEqual([true])
    expect(matchHotels(rows, '   ')).toEqual(rows)
  })
})

describe('the town page', () => {
  const render = (slug: string) => {
    const html = renderToStaticMarkup(TownTransferPage({ params: { town: slug } }))
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? '{}')
    return { html, text: strip(html), ld }
  }

  test('one static page per town, and nothing else', () => {
    expect(generateStaticParams()).toEqual(TRANSFER_TOWNS.map((t) => ({ town: t.slug })))
    expect(dynamicParams).toBe(false)
    let thrown: unknown
    try { TownTransferPage({ params: { town: 'kingston' } }) } catch (err) { thrown = err }
    expect(isNotFoundError(thrown)).toBe(true)
  })

  test.each(TRANSFER_TOWNS.map((t) => [t.slug]))('%s: one heading, every hotel linked with its fares', (slug) => {
    const town = townBySlug(slug)!
    const { html, text } = render(slug)
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    expect(text).toContain(town.heading)
    const hotels = townHotels(town)
    const f = townFares(town)
    const same = f.oneWay.min === f.oneWay.max && f.roundTrip.min === f.roundTrip.max
    // The top leads with the fare most hotels pay and says how many; where they all pay it, it says so.
    const usual = townUsualFare(town)
    expect(text).toContain(usual.every ? 'Every hotel here' : `Most hotels here (${usual.count} of ${usual.of})`)
    expect(text).toContain(`$${usual.oneWayUsd} one way $${usual.roundTripUsd} round trip`)
    if (!usual.every) expect(text).toContain(`Every hotel's own fare is in the list (${fareWords(f.oneWay)} one way).`)
    // Each hotel links its page; where fares differ, the row carries them and reads them out in full.
    for (const h of hotels) {
      const row = html.match(new RegExp(`<a [^>]*href="/transfers/${h.id}"[^>]*>([\\s\\S]*?)</a>`))?.[1]
      expect(row, h.id).toBeDefined()
      const rowText = strip(row!)
      expect(rowText, h.id).toContain(h.shortName)
      if (same) expect(rowText, h.id).not.toContain('$')
      else expect(rowText, h.id).toContain(`$${h.oneWayUsd} one way, / $${h.roundTripUsd} round trip`)
    }
  })

  test('hotel names drop only the town\'s own suffix, and stay distinct', () => {
    for (const t of TRANSFER_TOWNS) {
      const named = townHotels(t).filter((h) => !h.other)
      expect(new Set(named.map((h) => h.shortName)).size, t.slug).toBe(named.length)
      for (const h of named) {
        for (const w of t.suffixes) {
          expect(h.shortName.endsWith(`, ${w}`) || h.shortName.endsWith(` (${w})`), h.id).toBe(false)
        }
        expect(h.name.startsWith(h.shortName), h.id).toBe(true)
        expect(h.shortName.length, h.id).toBeGreaterThan(3)
      }
      expect(townHotels(t).at(-1)?.shortName).toBe('Any other hotel or villa')
    }
    expect(shortHotelName('Banana Shout Resort, Negril', townBySlug('negril')!)).toBe('Banana Shout Resort')
    expect(shortHotelName('Princess Grand Jamaica, Green Island', townBySlug('negril')!)).toBe('Princess Grand Jamaica, Green Island')
    expect(shortHotelName('Riu Palace Aquarelle (Falmouth)', townBySlug('falmouth')!)).toBe('Riu Palace Aquarelle')
    expect(shortHotelName('Azul Beach Resort Negril', townBySlug('negril')!)).toBe('Azul Beach Resort Negril')
  })

  test('the fare the top leads with is the one most hotels pay', () => {
    for (const t of TRANSFER_TOWNS) {
      const named = townHotels(t).filter((h) => !h.other)
      const u = townUsualFare(t)
      const paying = named.filter((h) => h.oneWayUsd === u.oneWayUsd && h.roundTripUsd === u.roundTripUsd).length
      expect(paying, t.slug).toBe(u.count)
      expect(u.of, t.slug).toBe(named.length)
      // No other fare is paid by more hotels.
      for (const h of named) {
        expect(named.filter((x) => x.oneWayUsd === h.oneWayUsd && x.roundTripUsd === h.roundTripUsd).length, h.id).toBeLessThanOrEqual(u.count)
      }
    }
    expect(townUsualFare(townBySlug('negril')!).every).toBe(true)
  })

  test('the cancellation line is the rate the refunds use, never typed', () => {
    const { text } = render('negril')
    expect(text).toContain(`${Math.round((1 - ADMIN_CHARGE_RATE) * 100)}% back if you cancel within ${CANCELLATION_WINDOW_HOURS} hours of booking`)
  })

  test.each(TRANSFER_TOWNS.map((t) => [t.slug]))('%s: the answers on the page are the ones in its structured data', (slug) => {
    const town = townBySlug(slug)!
    const { html, ld } = render(slug)
    const faq = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'FAQPage')
    const shown = Array.from(html.matchAll(/<h3>([^<]+)<\/h3>/g), (m) => m[1].replace(/&#x27;/g, "'").replace(/&amp;/g, '&'))
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual(shown)
    expect(shown).toEqual(faqsFor(town).map((f) => f.q))
    const service = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'TaxiService')
    expect(service.provider.name).toBe('MAPL Tours Jamaica')
    expect(service.offers.lowPrice).toBe(String(townFares(town).oneWay.min))
    expect(service.offers.highPrice).toBe(String(townFares(town).roundTrip.max))
    expect(service.hasOfferCatalog.itemListElement).toHaveLength(townHotels(town).length)
    const crumbs = ld['@graph'].find((n: { '@type': string }) => n['@type'] === 'BreadcrumbList')
    expect(crumbs.itemListElement.at(-1).item).toBe(`https://mapltours.com${townPath(town)}`)
  })

  test('the general answers a town page repeats all exist, word for word', () => {
    for (const q of TOWN_GENERAL_FAQS) expect(TRANSFER_FAQS.map((f) => f.q)).toContain(q)
    for (const t of TRANSFER_TOWNS) expect(faqsFor(t)).toHaveLength(2 + TOWN_GENERAL_FAQS.length)
  })

  test('house rules: no em dash, no space before punctuation, the brand in full, no "MAPL Tours" alone', () => {
    for (const t of TRANSFER_TOWNS) {
      const { text, html } = render(t.slug)
      expect(text, t.slug).not.toContain('—')
      expect(text.replace(/ \/ /g, '/'), t.slug).not.toMatch(/\w\s+[,.:;?]/)
      expect(html, t.slug).not.toMatch(/MAPL Tours(?! Jamaica)/)
    }
  })

  test('no fare is typed in the page or the list: every one comes from the card', () => {
    for (const f of ['app/transfers/to/[town]/page.tsx', 'components/transfers/TownHotelList.tsx', 'components/transfers/TownMap.tsx', 'lib/transfer-towns.ts']) {
      const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      expect(src, f).not.toMatch(/\$\d/)
    }
  })

  test('metadata: canonical lower-case address, description from the card', () => {
    for (const t of TRANSFER_TOWNS) {
      const meta = generateMetadata({ params: { town: t.slug } })
      expect(meta.alternates?.canonical).toBe(`https://mapltours.com${townPath(t)}`)
      expect(String(meta.description)).toContain(fareWords(townFares(t).oneWay))
    }
    expect(generateMetadata({ params: { town: 'nowhere' } }).robots).toEqual({ index: false, follow: false })
  })
})

describe('the ways in', () => {
  test('/transfers lists every town page, with its lowest fare', () => {
    seen.length = 0
    renderToStaticMarkup(<TransfersPage />)
    expect(seen.at(-1)?.towns).toEqual(townLinks())
    const html = renderToStaticMarkup(<HotelDirectory towns={townLinks()} />)
    for (const t of TRANSFER_TOWNS) {
      expect(html).toContain(`href="${townPath(t)}"`)
      expect(strip(html)).toContain(`from $${townFares(t).oneWay.min}`)
    }
  })

  test('every hotel page in a town links back to it', () => {
    for (const d of DESTINATIONS) {
      const intro = hotelIntroFor(d)
      const town = townOf(d)
      expect(intro.town, d.id).toEqual(town ? { name: town.name, href: townPath(town) } : null)
      const html = renderToStaticMarkup(<HotelDetails hotel={intro} trustItems={<></>} />)
      if (town) expect(html, d.id).toContain(`href="${townPath(town)}"`)
      else expect(html, d.id).not.toContain('/transfers/to/')
    }
  })

  test('the sitemap names every town page once', () => {
    const urls = sitemap().map((e) => e.url)
    for (const t of TRANSFER_TOWNS) expect(urls.filter((u) => u === `https://mapltours.com${townPath(t)}`)).toHaveLength(1)
  })
})
