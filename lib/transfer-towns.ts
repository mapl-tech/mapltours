/**
 * Airport transfers by town: the /transfers/to/<town> pages, and the town links on /transfers, the hotel pages, the
 * sitemap and llms.txt.
 *
 * Owner, Dec 8 2026, after ChatGPT Business showed 886 mentions but 57 clicks in 28 days, the top topics being
 * "travel routes, schedules and fares": travellers ask how to get from Montego Bay airport to a town and what it
 * costs, and the site had a page per hotel but none per town. Chosen in the question dialog ("Town pages"), with
 * "Use sentinel to make everything 100/100 and award winning. There can be no mistakes".
 *
 * Nothing here is typed that the rate card already knows. A town is the pickup area every other reader already uses
 * (lib/tour-zone-of zoneOfDestination: checkout, the tour prices, the agents), plus the south coast, which no tour is
 * sold from but every ride is; its fares are getTransferPrice, the checkout's own; its drive is the rate card's zone
 * range (ZONES[zone].duration, the figure every hotel page and the pickup lead already use); its parishes are its
 * hotels' own. Hotels in no town (Oracabessa and Port Maria) stay on /transfers.
 *
 * A town page books nothing itself: every hotel on it links to that hotel's own page, whose quote card is the one
 * /transfers uses. So the checkout, Stripe and the webhook never see a town.
 */

import { DESTINATIONS, ZONES, getTransferPrice, reopensAhead, type TransferDestination, type TransferZone } from './airport-transfers'
import { TRANSFER_FAQS } from './airport-transfers-content'
import { zoneOfDestination } from './tour-zone-of'
import type { TourZone } from './tour-zones'

export interface TransferTown {
  /** The path segment: /transfers/to/<slug>. */
  slug: string
  /** The town as a link or a list names it ("Negril", "Falmouth & Trelawny"). */
  name: string
  /** The page's one heading. */
  heading: string
  /** The page title before " | MAPL Tours Jamaica". */
  title: string
  /** Which rate-card hotels belong to it. */
  area: TourZone | 'south_coast'
  /** The town's own name as hotel names end with it (", Negril", " (Falmouth)"): dropped from the names on its own
   *  page, where it says nothing. A suffix that tells the guest something (", Green Island", "(Whitehouse)") stays. */
  suffixes: string[]
}

/** West to east, the order the tour areas and the rate card read in; the south coast last. */
export const TRANSFER_TOWNS: TransferTown[] = [
  { slug: 'negril', name: 'Negril', heading: 'Montego Bay airport to Negril', title: 'Montego Bay Airport to Negril Transfers', area: 'negril', suffixes: ['Negril'] },
  { slug: 'lucea', name: 'Lucea & Hanover', heading: 'Montego Bay airport to Lucea & Hanover', title: 'Montego Bay Airport to Lucea Transfers', area: 'lucea', suffixes: ['Lucea', 'Hanover'] },
  { slug: 'montego-bay', name: 'Montego Bay & Rose Hall', heading: 'Montego Bay airport to Rose Hall & Montego Bay', title: 'Montego Bay Airport to Rose Hall & Montego Bay Hotels', area: 'montego_bay', suffixes: ['Montego Bay'] },
  { slug: 'falmouth', name: 'Falmouth & Trelawny', heading: 'Montego Bay airport to Falmouth & Trelawny', title: 'Montego Bay Airport to Falmouth Transfers', area: 'trelawny', suffixes: ['Falmouth'] },
  { slug: 'runaway-bay', name: 'Runaway Bay', heading: 'Montego Bay airport to Runaway Bay', title: 'Montego Bay Airport to Runaway Bay Transfers', area: 'runaway_bay', suffixes: ['Runaway Bay'] },
  { slug: 'ocho-rios', name: 'Ocho Rios', heading: 'Montego Bay airport to Ocho Rios', title: 'Montego Bay Airport to Ocho Rios Transfers', area: 'ocho_rios', suffixes: ['Ocho Rios'] },
  { slug: 'south-coast', name: 'Treasure Beach & the South Coast', heading: 'Montego Bay airport to Treasure Beach & the South Coast', title: 'Montego Bay Airport to Treasure Beach Transfers', area: 'south_coast', suffixes: ['Treasure Beach'] },
]

export const townPath = (town: Pick<TransferTown, 'slug'>) => `/transfers/to/${town.slug}`

/** A town as a link elsewhere (/transfers): its name, its page, its lowest one-way fare. */
export interface TownLink { name: string; href: string; fromUsd: number }

/** The town a rate-card hotel belongs to, or null (Oracabessa and Port Maria). */
export function townOf(d: Pick<TransferDestination, 'id' | 'zone' | 'parish'>): TransferTown | null {
  const area = zoneOfDestination(d)
  if (area) return TRANSFER_TOWNS.find((t) => t.area === area) ?? null
  // No tour is sold from the south coast, so it is in no tour area; the rides still are.
  if (d.zone === 'E' && (d.parish === 'St. Elizabeth' || d.parish === 'Westmoreland')) return TRANSFER_TOWNS.find((t) => t.area === 'south_coast') ?? null
  return null
}

/** Exact, lower case: the canonical address. Any other casing is a different page, so it 404s. */
export function townBySlug(slug: string): TransferTown | undefined {
  return TRANSFER_TOWNS.find((t) => t.slug === slug)
}

export const isOtherRow = (d: Pick<TransferDestination, 'id'>) => d.id.endsWith('-other')

const destinationsIn = (town: TransferTown) => DESTINATIONS.filter((d) => townOf(d)?.slug === town.slug)

/** The parishes the town's hotels are in, most hotels first ("Westmoreland", "Hanover"). */
export function townParishes(town: TransferTown): string[] {
  const count = new Map<string, number>()
  for (const d of destinationsIn(town)) count.set(d.parish, (count.get(d.parish) ?? 0) + 1)
  return Array.from(count.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')).map(([p]) => p)
}

export interface TownHotel {
  id: string
  /** The rate card's name ("Banana Shout Resort, Negril"): structured data, search, llms.txt. */
  name: string
  /** As the town's own page shows it ("Banana Shout Resort"; "Any other hotel or villa"). */
  shortName: string
  oneWayUsd: number
  roundTripUsd: number
  /** A reopening still ahead ("Q1 2027"), else null. */
  reopens: string | null
  /** The town's "Other hotel or villa" row. */
  other: boolean
}

/** The town's hotels with their fares, A to Z, its "Other hotel or villa" row last (as on /transfers). */
export function townHotels(town: TransferTown, now: Date = new Date()): TownHotel[] {
  return destinationsIn(town)
    .map((d) => {
      const oneWayUsd = getTransferPrice(d.id, 'one_way')
      const roundTripUsd = getTransferPrice(d.id, 'round_trip')
      if (oneWayUsd == null || roundTripUsd == null) return null
      const other = isOtherRow(d)
      return { id: d.id, name: d.name, shortName: other ? 'Any other hotel or villa' : shortHotelName(d.name, town), oneWayUsd, roundTripUsd, reopens: reopensAhead(d.reopens, now) ?? null, other }
    })
    .filter((h): h is TownHotel => h !== null)
    .sort((a, b) => Number(a.other) - Number(b.other) || a.name.localeCompare(b.name, 'en'))
}

/** A hotel's name without its town's own suffix: "Banana Shout Resort, Negril" reads "Banana Shout Resort" on the
 *  Negril page. Only the town's own words go; anything else after the comma stays. */
export function shortHotelName(name: string, town: Pick<TransferTown, 'suffixes'>): string {
  for (const w of town.suffixes) {
    for (const tail of [`, ${w}`, ` (${w})`]) {
      if (name.endsWith(tail) && name.length > tail.length) return name.slice(0, -tail.length).trim()
    }
  }
  return name
}

export interface FareRange { min: number; max: number }

/** The fare most of the town's hotels charge, and how many: the price a town page leads with. */
export function townUsualFare(town: TransferTown): { oneWayUsd: number; roundTripUsd: number; count: number; of: number; every: boolean } {
  const named = townHotels(town).filter((h) => !h.other)
  const tally = new Map<string, { oneWayUsd: number; roundTripUsd: number; count: number }>()
  for (const h of named) {
    const key = `${h.oneWayUsd}/${h.roundTripUsd}`
    const t = tally.get(key) ?? { oneWayUsd: h.oneWayUsd, roundTripUsd: h.roundTripUsd, count: 0 }
    t.count++
    tally.set(key, t)
  }
  // The commonest fare; a tie goes to the dearer one, so the headline never undersells the bill.
  const best = Array.from(tally.values()).sort((a, b) => b.count - a.count || b.oneWayUsd - a.oneWayUsd)[0]
  return { ...best, of: named.length, every: best.count === named.length }
}

/** The drive most of the town's hotels are, short, for the map: "75 to 90 min", "under 20 min". */
export function townDriveShort(town: TransferTown): string {
  const count = new Map<TransferZone, number>()
  for (const d of destinationsIn(town)) count.set(d.zone, (count.get(d.zone) ?? 0) + 1)
  const main = Array.from(count.keys()).reduce((a, b) => ((count.get(b) ?? 0) > (count.get(a) ?? 0) ? b : a))
  const d = zoneDrive(main)
  return d.min == null ? `under ${d.max} min` : `${d.min} to ${d.max} min`
}

/** The lowest and highest fare across the town's hotels. */
export function townFares(town: TransferTown): { oneWay: FareRange; roundTrip: FareRange; hotels: number } {
  const hotels = townHotels(town)
  const range = (xs: number[]): FareRange => ({ min: Math.min(...xs), max: Math.max(...xs) })
  return { oneWay: range(hotels.map((h) => h.oneWayUsd)), roundTrip: range(hotels.map((h) => h.roundTripUsd)), hotels: hotels.length }
}

/**
 * A zone's drive from MBJ as the rate card states it ("Under 20 min from MBJ", "35–45 min from MBJ"), in minutes.
 * tests/unit/transfer-towns.spec.ts holds every zone to it, and each max to ZoneInfo.driveMaxMin.
 */
export function zoneDrive(zone: TransferZone): { min: number | null; max: number } {
  const z = ZONES[zone]
  const range = /(\d+)\s*[–-]\s*(\d+)/.exec(z.duration)
  if (range) return { min: Number(range[1]), max: Number(range[2]) }
  return { min: null, max: z.driveMaxMin }
}

const driveWords = (d: { min: number | null; max: number }) =>
  d.min == null ? `under ${d.max} minutes` : `about ${d.min} to ${d.max} minutes`

/**
 * The town's drive from MBJ in words, from the zones its hotels are in. One zone: its range ("about 75 to 90
 * minutes"). Hotels in a farther zone too (Round Hill in Montego Bay, three Trelawny hotels by Falmouth): the range
 * most of them are in, then the farthest ("under 20 minutes to most hotels, up to 60 minutes to the farthest").
 */
export function townDrive(town: TransferTown): { max: number; words: string } {
  const count = new Map<TransferZone, number>()
  for (const d of destinationsIn(town)) count.set(d.zone, (count.get(d.zone) ?? 0) + 1)
  const zones = Array.from(count.keys())
  const main = zones.reduce((a, b) => ((count.get(b) ?? 0) > (count.get(a) ?? 0) ? b : a))
  const mainDrive = zoneDrive(main)
  const max = Math.max(...zones.map((z) => zoneDrive(z).max))
  const words = max > mainDrive.max
    ? `${driveWords(mainDrive)} to most hotels, up to ${max} minutes to the farthest`
    : driveWords(mainDrive)
  return { max, words }
}

/** "$108" or "$72 to $90". */
export function fareWords(r: FareRange): string {
  return r.min === r.max ? `$${r.min}` : `$${r.min} to $${r.max}`
}

/** The town's fare line, the way a hotel page writes its own. */
export function townFareSentence(town: TransferTown): string {
  const f = townFares(town)
  const same = f.oneWay.min === f.oneWay.max && f.roundTrip.min === f.roundTrip.max
  return `${fareWords(f.oneWay)} one way or ${fareWords(f.roundTrip)} round trip for the whole vehicle, 1 to 4 guests${same ? '' : ', depending on the hotel'}.`
}

/** "Negril", "Lucea and Hanover": the town in a sentence or a question. */
export const townInWords = (town: TransferTown) => town.name.replace(/ & /g, ' and ')

export interface TownFaq { q: string; a: string }

/** The two answers that are this town's own: what it costs and how long it takes. Both from the card. */
export function townFaqs(town: TransferTown): TownFaq[] {
  const f = townFares(town)
  const drive = townDrive(town)
  const place = townInWords(town)
  const same = f.oneWay.min === f.oneWay.max && f.roundTrip.min === f.roundTrip.max
  return [
    {
      q: `How much is a private transfer from Montego Bay airport to ${place}?`,
      a: same
        ? `${fareWords(f.oneWay)} one way or ${fareWords(f.roundTrip)} round trip, for the whole vehicle and 1 to 4 guests. The fare is all-in and locked at checkout.`
        : `${fareWords(f.oneWay)} one way or ${fareWords(f.roundTrip)} round trip, depending on the hotel, for the whole vehicle and 1 to 4 guests. Each hotel's own fare is in the list on this page. The fare is all-in and locked at checkout.`,
    },
    {
      q: `How long is the drive from Montego Bay airport to ${place}?`,
      a: `The drive from Sangster International Airport (MBJ) is ${drive.words}, straight to your hotel in a private vehicle for your party alone.`,
    },
  ]
}

/** The rides' general answers a town page repeats, by their question (tests/unit/transfer-towns.spec.ts: each exists). */
export const TOWN_GENERAL_FAQS = [
  'Is the price really flat for 1–4 passengers?',
  'What happens if my flight is delayed?',
  'How do I find my driver at MBJ?',
  'How do we set the pickup for our flight home?',
  'What is your cancellation policy?',
]

/** Every answer on a town page, in order: the town's own two, then the general ones. */
export function faqsFor(town: TransferTown): TownFaq[] {
  const general = TOWN_GENERAL_FAQS.map((q) => TRANSFER_FAQS.find((f) => f.q === q)).filter((f): f is TownFaq => !!f)
  return [...townFaqs(town), ...general]
}

/** Every town as a link, west to east, with its lowest one-way fare (the /transfers directory). */
export function townLinks(): TownLink[] {
  return TRANSFER_TOWNS.map((t) => ({ name: t.name, href: townPath(t), fromUsd: townFares(t).oneWay.min }))
}
