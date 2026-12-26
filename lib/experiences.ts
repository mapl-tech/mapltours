import { HERO, DESTINATIONS } from './images'
import { TOUR_ZONES, type TourZone } from './tour-zones'
import { applyRateCards, type RateCard } from './tour-rates'
import rateSnapshot from './tour-rates.snapshot.json'
import { isTourPaused } from './tour-pause'

export type ExperienceCategory = 'Adventure' | 'Nature' | 'Music' | 'Food' | 'Culture' | 'Water'

export interface Comment {
  id: number
  user: string
  avatar: string
  text: string
  time: string
  likes: number
}

/**
 * How the operator charges for a tour. Four shapes cover the whole rate sheet:
 *
 *  group      a flat rate covering a party of 1..tierMax (a private tour: one
 *             person or four pay the same), then `extraPerPerson` x party
 *             size once the party is larger.
 *  per_person `baseRate` per head up to tierMax, then the discounted
 *             `extraPerPerson` per head for larger parties.
 *  by area    a group tour with `zoneRates`: the flat rate for 1..tierMax
 *             depends on the zone the guest is picked up from (lib/tour-zones),
 *             and each guest past tierMax ADDS `extraPerPerson` on top of it
 *             (Collin, Nov 12 2026: "Any additional person is $50 per person").
 *  by area, per person
 *             a per_person tour with `zoneRates`: every guest pays the rate of
 *             the zone the party is picked up from, whatever the party's size
 *             (Collin, Nov 13 2026, bamboo rafting: "$100 per person", "$90
 *             per person" from Montego Bay, "$150 per person" from Negril).
 *             He gave one rate per area and none for bigger parties, so
 *             `tierMax` and `extraPerPerson` do not apply to this shape.
 *
 * `perPersonAddon` is added for every guest in any shape: the second site's
 * entry when two sights share one day ($30 a head for Dunn's River + Blue Hole).
 *
 * These are the OPERATOR's costs. What the customer pays is derived from them
 * by tourPrice(), which adds MAPL's margin and covers card processing. The
 * live rate cards are edited in /admin/tour-rates and published with each
 * deploy (lib/tour-rates.ts); the values in the catalog below are the
 * defaults they start from.
 */
export interface TourPricing {
  mode: 'group' | 'per_person'
  /**
   * Operator cost for a party of 1..tierMax (flat for group, per head
   * otherwise). For a tour priced by area it is the cheapest zone's rate, kept
   * so a reader that knows nothing of zones still prints a true "from".
   */
  baseRate: number
  tierMax: number
  /**
   * Operator cost PER PERSON once the party exceeds tierMax: the whole party
   * per head for group and per_person, each extra guest on top of the zone
   * rate for a group tour priced by area. Unused by a per-person tour priced
   * by area, whose every guest pays the zone's rate.
   */
  extraPerPerson: number
  /**
   * Operator rate by pickup zone: for the party of 1..tierMax on a group
   * tour, for each guest on a per_person one. A zone left out is not sold online.
   */
  zoneRates?: Partial<Record<TourZone, number>>
  /** Added for every guest on top of everything else. */
  perPersonAddon?: number
}

/** True when the price depends on where the guest is picked up. */
export function isZonePriced(p: TourPricing): boolean {
  return !!p.zoneRates && Object.values(p.zoneRates).some((v) => typeof v === 'number')
}

/** The zones this tour is sold from, west to east. */
export function zonesSold(p: TourPricing): TourZone[] {
  return isZonePriced(p) ? TOUR_ZONES.filter((z) => typeof p.zoneRates?.[z] === 'number') : []
}

/** Whether a guest picked up in this zone can book it online. Always true for a tour not priced by area. */
export function zoneSells(p: TourPricing, zone: TourZone | null | undefined): boolean {
  if (!isZonePriced(p)) return true
  return !!zone && typeof p.zoneRates?.[zone] === 'number'
}

/** The zones a tour priced by area is NOT sold from online, west to east. Empty for any other tour. */
export function zonesNotSold(p: TourPricing): TourZone[] {
  return isZonePriced(p) ? TOUR_ZONES.filter((z) => typeof p.zoneRates?.[z] !== 'number') : []
}

/** The town a guest knows each zone by, for sentences (the full labels carry "&"). */
export const ZONE_TOWN: Record<TourZone, string> = {
  negril: 'Negril',
  lucea: 'Lucea',
  montego_bay: 'Montego Bay',
  trelawny: 'Falmouth',
  runaway_bay: 'Runaway Bay',
  ocho_rios: 'Ocho Rios',
}

const listWords = (words: string[], last: 'and' | 'or') =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`

/**
 * Where a tour priced by area is booked online, in a guest's words: "from
 * Negril to Montego Bay" for a run of three or more neighbouring areas, else
 * the towns ("in Negril and Lucea").
 */
export function soldFromPhrase(p: TourPricing): string {
  const sold = zonesSold(p)
  const idx = sold.map((z) => TOUR_ZONES.indexOf(z))
  const neighbours = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1)
  if (sold.length >= 3 && neighbours) return `from ${ZONE_TOWN[sold[0]]} to ${ZONE_TOWN[sold[sold.length - 1]]}`
  return `in ${listWords(sold.map((z) => ZONE_TOWN[z]), 'and')}`
}

/**
 * The tour page's line under the area prices: names the areas the tour is not
 * booked from online, so a guest staying there knows before checkout
 * (Rick's Cafe from the Ocho Rios side, Nov 16 2026), then the usual offer.
 */
export function notSoldAreasNote(p: TourPricing): string {
  const off = zonesNotSold(p)
  return off.length
    ? `Not booked online from ${listWords(off.map((z) => ZONE_TOWN[z]), 'or')}. Staying there or anywhere else? Write to us for a price.`
    : 'Staying somewhere else? Write to us for a price.'
}

/**
 * Checkout's sentence when the guest's pickup is outside the areas a tour is
 * booked from: where it IS booked, and the two things they can do (write for
 * a price, or remove it). Never "choose another pickup": a guest cannot move
 * hotels to buy a tour.
 */
export function notSoldOnlineLine(title: string, p: TourPricing, zone: TourZone | null | undefined): string {
  return `${title} is booked online only for pickups ${soldFromPhrase(p)}. For a pickup ${zone ? `in ${ZONE_TOWN[zone]}` : 'there'}, write to contact@mapltours.com and we will send you a price, or remove it from your trip.`
}

/** True when every guest pays their own pickup zone's rate: a per-person tour priced by area. */
export function isPerPersonByArea(p: TourPricing): boolean {
  return p.mode === 'per_person' && isZonePriced(p)
}

/**
 * The zone's rate (the flat rate for 1..tierMax on a group tour, the rate per
 * guest on a per-person one): the zone's own when it is sold there, otherwise
 * the cheapest zone's, which is what every "from" price shows. Checkout never
 * relies on the fallback: priceTourCart refuses a tour priced by area unless
 * zoneSells() is true for the guest's zone.
 */
function partyRate(p: TourPricing, zone: TourZone | null | undefined): number {
  if (!isZonePriced(p)) return p.baseRate
  if (zone && typeof p.zoneRates?.[zone] === 'number') return p.zoneRates[zone] as number
  return Math.min(...zonesSold(p).map((z) => p.zoneRates?.[z] as number))
}

/**
 * MAPL's profit on a tour, as a share of the operator's rate, after card fees
 * and after paying the operator: 15% since Nov 24 2026 (owner, asking whether
 * MAPL made 15% on rides and tours: "reduce tours by 3.22%", then "reduce both
 * to 15%"). Every tour price fell, about 3% on average.
 *
 * Paying the operator costs nothing since Nov 23 2026: the payout job pays
 * Collin's own Wise account, balance to balance, with no fee (lib/payouts),
 * so a tour carries no payout allowance. If the operator is ever paid by a
 * route that costs money again, the price has to carry that cost again.
 *
 * History: from Nov 19 to Nov 24 a tour carried 18.22% plus 0.3% for paying
 * the operator by Wise to a US receiving account. Before Nov 19 it carried a
 * 15% margin and a 5% cover for paying by Remitly (which really took 1.78%
 * plus about US$2.80 a payment), grossed up for card fees of 5.7% (2.9% +
 * 0.8% for a foreign card + Stripe's 2% conversion to Canadian dollars).
 * A per-person price still multiplies out: n guests never pay more than n
 * times the price for one, because the card's fixed fee is charged once.
 * tests/unit/tour-price-rule.spec.ts holds every tour, pickup area and party
 * size of 1 to 12 to that.
 */
export const TOUR_MARGIN = 0.15
/**
 * Card processing on a US-dollar charge that Stripe settles in US dollars:
 * 2.9% + 0.8% for a foreign card (measured on the live charges, which showed
 * the 2% conversion as its own line), and a fixed fee taken as US$0.30 (it
 * was C$0.30, about US$0.22, while the account settled in Canadian dollars).
 */
const CARD_RATE = 0.037
const CARD_FIXED = 0.3

/**
 * What MAPL owes the operator for a party of this size. `zone` matters only
 * for a tour priced by area; without one (or from a zone it is not sold in)
 * the cheapest zone is used, which is the "from" price.
 */
export function tourOperatorCost(p: TourPricing, travelers: number, zone?: TourZone | null): number {
  const n = Math.max(1, Math.round(travelers))
  const addon = (p.perPersonAddon ?? 0) * n
  if (isZonePriced(p)) {
    // Per person by area: the zone's rate for every guest, at any party size.
    if (p.mode === 'per_person') return partyRate(p, zone) * n + addon
    return partyRate(p, zone) + p.extraPerPerson * Math.max(0, n - p.tierMax) + addon
  }
  if (n <= p.tierMax) {
    return (p.mode === 'group' ? p.baseRate : p.baseRate * n) + addon
  }
  return p.extraPerPerson * n + addon
}

/**
 * All-in price the customer pays for a party of this size: operator cost plus
 * MAPL's margin, grossed up so card processing does not eat it. Rounded UP so
 * a booking can never come in under cost. Paying the operator costs nothing
 * (see TOUR_MARGIN), so nothing else is in it.
 */
export function tourPrice(p: TourPricing, travelers: number, zone?: TourZone | null): number {
  const cost = tourOperatorCost(p, travelers, zone)
  return Math.ceil((cost * (1 + TOUR_MARGIN) + CARD_FIXED) / (1 - CARD_RATE))
}

/** The price for this party from every zone the tour is sold in, west to east. */
export function zonePrices(p: TourPricing, travelers: number): { zone: TourZone; price: number }[] {
  return zonesSold(p).map((zone) => ({ zone, price: tourPrice(p, travelers, zone) }))
}

/**
 * How to label a tour's headline price. A group tour covers the whole party
 * up to tierMax, so labelling it "/person" would overstate what a couple pays
 * and understate what a group of six pays.
 */
/**
 * Where a tour runs, as guests read it: "Ocho Rios, St. Ann", or just
 * "Hanover" when the place is the parish (Collin's sheet names only the
 * parish for some tours), never "Hanover, Hanover".
 */
export function placeLabel(p: { destination: string; parish?: string | null }): string {
  return p.parish && p.parish !== p.destination ? `${p.destination}, ${p.parish}` : p.destination
}

export function priceUnitLabel(p: TourPricing): string {
  if (p.mode !== 'group') return 'per person'
  // Every guest adds to a price with a per-person add-on, so its headline
  // (the price for one) is not a group price.
  return p.perPersonAddon ? 'for 1 person' : `up to ${p.tierMax} people`
}

/**
 * The caption under a line total, e.g. "3 × $85.00" or "Private tour, up to
 * 3 people". It must always reconcile with tourPrice(p, travelers): the
 * checkout previously printed `catalogPrice × travelers`, which for a group
 * tour claimed 5 × $351 next to a $478 total.
 *
 * Returns null when no per-head figure is meaningful (a flat group rate), so
 * the caller can render the tier language instead of fake arithmetic.
 */
export function perTravelerPrice(p: TourPricing, travelers: number, zone?: TourZone | null): number | null {
  const n = Math.max(1, Math.round(travelers))
  // A flat group rate covers the whole party: dividing it by heads would
  // invent a per-person price that is not what anyone is charged. A tour
  // priced by area is a flat rate plus extras, never a per-head price.
  if (p.mode === 'group' && (n <= p.tierMax || isZonePriced(p))) return null
  const total = tourPrice(p, n, zone)
  // Only claim "N x $X" when it multiplies back to the exact total. A party
  // of 5 on a $478 tour is $95.60 each, which displays as $96 and reads as
  // $480: the caption would contradict the total sitting beside it.
  return total % n === 0 ? total / n : null
}

export interface Experience {
  id: number
  destination: string
  parish: string
  title: string
  /** Operator rate card. Source of truth for every price shown or charged. */
  pricing: TourPricing
  /**
   * The smallest party the operator takes, when it is more than one. Read by
   * the tour email so a party below it is never offered the tour. Checkout
   * does not enforce it yet. Collin, Nov 14 2026: "for all excursions it has
   * to be 2 or more person to book any excursions", so every tour will need
   * 2, not only the ones marked here; whether a solo guest is refused or pays
   * for two is the owner's decision (asked the same day), and nothing in
   * checkout, the cart or the agent tools changes until he makes it.
   */
  minGuests?: number
  /**
   * All-in price for the SMALLEST party, i.e. what the cards advertise. For a
   * group tour this covers up to `pricing.tierMax` people; for a per-person
   * tour it is one traveler; for a tour priced by area it is the cheapest
   * zone's, shown as a "from". Derived from `pricing` when the catalog loads,
   * never set by hand.
   */
  price: number
  /**
   * Time AT the activity, saying where it is spent ("2 hrs at the falls"),
   * or "Half day" / "Full day" for a package the day revolves around. Not the
   * guest's whole outing: that is `fromHotel`. parseDurationHours reads the
   * first number before "hr" (or the day words) for the 8-hour daily cap in
   * the cart and at checkout, so the words after the number are free text.
   */
  duration: string
  youtubeId?: string
  rating: number
  reviews: number
  category: ExperienceCategory
  creator: string
  followers: string
  gradient: string
  emoji: string
  image: string
  video: string
  /**
   * True when the clip is stock footage of the activity, not of this place:
   * the reel then paints `image` before the clip instead of the clip's first
   * frame, so the first thing seen keeps the card's promise even where the
   * moving picture cannot. Drop the flag when a clip of the place lands.
   */
  genericClip?: boolean
  description: string
  tags: string[]
  highlights?: string[]
  /**
   * 'package' = a ready-made combo day the operator sells as one product.
   * Packages are deliberately kept OUT of the reel feed and the build your
   * own itinerary surfaces: every one is a recombination of activities also
   * sold singly, so mixing them there produces duplicate reels and lets a
   * guest book the same attraction twice.
   */
  kind: 'single' | 'package'
  /** For packages: ids of the single experiences this bundles. */
  includes?: number[]

  // ── Detail-page content ────────────────────────────────────────────────
  // All optional. The detail page renders each block only when it is present,
  // so an experience with none of these still produces a complete page and
  // nothing has to be invented to fill a section. Populate per tour as the
  // real operator information comes in.

  /** Full activity write-up. Falls back to `description` when absent. */
  about?: string
  /** e.g. 'Suitable for ages 8 and up'. */
  ages?: string
  /** Fitness or mobility notes a guest needs BEFORE booking. */
  fitness?: string
  /** What the price covers. */
  included?: string[]
  /** What the price does NOT cover, so there are no surprises on the day. */
  notIncluded?: string[]
  /** What to bring. */
  bring?: string[]
  /** Anything else worth knowing: weather policy, timings, etiquette. */
  additionalInfo?: string[]
  /** Where the day starts, when it is not simply hotel pickup. */
  meetingPoint?: string
  /**
   * How long the outing takes from the guest's hotel and back, by resort
   * area, written to follow "From your hotel and back:" ("Allow about 3
   * hours from Ocho Rios..."). Researched Oct 2026 from operators' published
   * itineraries and Google Maps midday drive times, with no lunch stop
   * unless the line says so. Shown in the details sheet, llms.txt and the
   * agent tools' get_tour.
   */
  fromHotel?: string
  comments: Comment[]
}

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/['']/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function getExperienceBySlug(slug: string): Experience | undefined {
  return experiences.find((e) => slugify(e.title) === slug)
}

export function getSlug(exp: Experience): string {
  return slugify(exp.title)
}

// These double as TEXT colors for the category label on white cards/pills,
// so each must clear WCAG AA (≥4.5:1 on #FFF). Music/Food were too light
// (2.7-3.4:1); darkened again to clear AAA (7:1) on white, --bg-warm and
// --surface while keeping the gold/amber and green hues.
export const CATEGORY_COLORS: Record<ExperienceCategory, string> = {
  Adventure: '#1A1A1A',
  Nature:    '#0A5C30',
  Music:     '#634C07',
  Food:      '#6B4C06',
  Culture:   '#0A5C30',
  Water:     '#1A1A1A',
}

export const HERO_IMAGE = HERO

export const DESTINATION_IMAGES: Record<string, string> = {
  ...DESTINATIONS,
}

/**
 * Ambient loop per tour. Only URLs already proven in this repo are used, so
 * nothing 404s; the three local files are fastest and are given to the tours
 * that lead the feed. Collins's own footage should replace these as it comes in.
 */
const VIDEOS = {
  // One DISTINCT, subject-verified video per tour (audited 2026-08-16: every
  // URL HEAD-checked 200, every subject confirmed from its Pexels page, no
  // file shared between tours). Our own reels replace the stock files as
  // they come in: blueHole and rafting are ours, transcoded to 1080p from
  // the 4K masters in Images/collins/reels/Generated Reels (gitignored).
  // Dunn's River itself, from the Scott and Tracy Traveling short
  // (youtube.com/shorts/v7hZg8SNnv8), used with their permission as the owner
  // confirmed on Dec 17 2026. 12 s from their sharpest copy: the wide view of
  // the whole falls, the climbers and the top, cropped clear of their title
  // card and handle. Their closing shot is a still photo with a slow zoom, and
  // reads as the video pausing: leave it out.
  waterfall:   '/media/video/dunns-river-falls-climb-v3.mp4',
  blueHole:    '/media/video/blue-hole-ocho-rios.mp4',
  rafting:     '/media/video/bamboo-rafting-guests.mp4',
  whiteRiver:  '/media/video/30800508.mp4',
  rastafari:   '/media/video/31466203.mp4',
  offRoad:     '/media/video/10571253.mp4',
  zipline:     '/media/video/35685214.mp4',
  horseback:   '/media/video/36685252.mp4',
  beachSwim:   '/media/video/10904849.mp4',
  jetSki:      '/media/video/15290251.mp4',
  // Sharp stock footage (Pexels 37524340, 4K, a drone closing on two riders
  // over open water, no land in shot): the old 720p clip was soft on a phone.
  // Not filmed in Jamaica; replace it when there is footage from here.
  parasail:    '/media/video/parasailing-open-sea.mp4',
  // The kind of shot Collin sent (Oct 5 2026): a drone straight down on a
  // guest lounging in a clear kayak. Both are stock from one Zanzibar drone
  // photographer on Pexels (dave white, 19358284 and 19358147), not
  // Collin's guests or his river; replace them with his own once a guest
  // agrees. The masters are already trimmed and framed (see mobileVideo).
  clearKayak:  '/media/video/19358284.mp4',
  // Real tubing on the White River, Ocho Rios, from Life With LRV's short
  // (youtube.com/shorts/Mfb02BZJWr0), used with permission as the owner
  // confirmed on Dec 17 2026: the big group floating past, then the river
  // opening up, 12 s in all.
  river:       '/media/video/river-tubing-ocho-rios.mp4',
  cliffDiving: '/media/video/27952003-v2.mp4',
  // Nine Mile itself, from E&K Vibe's tour video
  // (youtube.com/watch?v=Vdx0a3bkPAY), used with permission as the owner
  // confirmed on Dec 17 2026: the Marley mural, the childhood home, the LOVE
  // wall, the shops and the drummers, outdoor shots only (their own caption
  // says no video is allowed indoors).
  culture:     '/media/video/nine-mile-tour-v2.mp4',
  // Tubing + Clear Kayak (16): other moments of the same White River footage
  // as `river` above, so the two pages do not play the same clip.
  tubing:      '/media/video/tubing-kayak-combo.mp4',
  clearKayakPair: '/media/video/19358147.mp4',
  waterfall2:  '/media/video/33720041.mp4',
  offRoad2:    '/media/video/5319274.mp4',
  rasta2:      '/media/video/37177249.mp4',
  raftZip:     '/media/video/38230652-v2.mp4',
  // Stock cliff jumping in daylight, not Rick's, and no sunset in any frame
  // despite the name: every frame was checked (Sept 2026). Only the Triple
  // Pack plays it since Rick's got Collin's clip.
  cliffSunset: '/media/video/38902703-v2.mp4',
  // Collin's own footage of Rick's itself (Oct 2026): the first 12 s of
  // Images/Pictures from Collin's/Collins Videos/Rick's Cafe.mov (gitignored),
  // 30 fps, CRF 22. That file is a macOS screen recording of the clip with
  // the capture's selection outline and handles burned into its edges, so
  // the master is cut 12 px in from every side (2482x1376). The overhead
  // jumps sit left of centre, so unlike the other clips its 9:16 window is
  // placed per shot (see mobileVideo).
  ricksCafe:   '/media/video/ricks-cafe-cliff-diving-v2.mp4',
  // Real drone footage of a swimmer in the glow, from Royal Tours Vacations'
  // short (youtube.com/shorts/4c18Hg0fliI), used with permission as the owner
  // confirmed on Dec 17 2026. 8.5 s of it, from where the glow fills out.
  luminousLagoon: '/media/video/luminous-lagoon-v2.mp4',
} as const

/**
 * Phone versions of the clips above: 720x1280 centre crop, 30fps, about
 * 2.5 Mbps, 12 seconds, no audio, index at the front. Made with ffmpeg from
 * the files in /media/video (scratch script, Sept 2026); a unit test checks
 * every clip has both files. The desktop files run 3 to 54 MB at up to
 * 29 Mbps, which on cellular stalled or never started.
 *
 * ricksCafe's overhead jumps sit left of centre (about 37% of the width), so
 * its 9:16 window (774x1376, the full height) sits where the action is in
 * each shot instead of the centre: x=695 while the camera looks down on the
 * terrace, x=835 from the cut at 6.75 s (the platform, its flag and the
 * splash). Same x264 settings as the others:
 *   ffmpeg -i ricks-cafe-cliff-diving.mp4 -t 12 -vf "fps=30,crop=w=774:h=1376:
 *     x='if(lt(t,6.75),695,835)':y=0,scale=720:1280:flags=lanczos,setsar=1"
 *     -c:v libx264 -preset medium -crf 27 -maxrate 2500k -bufsize 5000k
 *     -profile:v high -level 4.0 -pix_fmt yuv420p -movflags +faststart -an
 *     m/ricks-cafe-cliff-diving.mp4
 *
 * Six phone clips are sharpened with Topaz's Starlight model (owner, Dec 25
 * 2026, after a three-reel test: "Do Starlight on the 6 weakest reels"): Raft +
 * Zip (38230652), the lagoon, Nine Mile, Rick's Cafe and the two 720p cliff
 * clips (27952003, 38902703). The frames each phone clip already showed (the
 * same seconds and the same 9:16 window, Rick's as above, at their own size and
 * 30 fps) went to Topaz and came back 1080x1920; the phone clip is that result
 * scaled to 720x1280 with the clip's own x264 settings (Nine Mile CRF 23 at
 * 3500k, the rest as above), so it is the same size as before and sharper. The
 * masters and the desktop card clips are unchanged, only renamed with -v2,
 * which every file of the clip needs so no phone keeps the old clip from its
 * 30-day cache. The Topaz results are kept in Images/topaz-starlight-2026-12-25
 * (gitignored); the comparison is in the owner's Downloads.
 *
 * The two clear-kayak clips come from 4K Pexels files (2160x3838) cut into
 * 1080x1920 masters, then the same x264 settings for the phone clip:
 * - 19358284 (tour 12): the first 9 s, unframed, at CRF 21 (its sparkling
 *   water made CRF 18 a 42 MB master). The drone rises from her; the phone
 *   clip is its first 4.45 s (`-t 4.45`), because a snorkeler swims into the
 *   top-left corner from 4.5 s. Upright, her head sits above the card's 4:3
 *   band while the drone is low, so the card clip is the first 5.5 s turned
 *   on its side like the listing photo (CUT in scripts/encode-card-clips.mjs).
 * - 19358147 (package 17): 3 s to 9 s, framed with crop=1944:3456:137:380
 *   (the kayak higher, clear of the reel's title; a boat comes in at 9 s,
 *   and seagrass reaches the right edge from about 8 s), at CRF 18; the
 *   phone clip is all of it.
 */
export function mobileVideo(video: string): string {
  return video.replace(/^\/media\/video\/([^/]+)\.mp4$/, '/media/video/m/$1.mp4')
}
/**
 * The same phone clip in HEVC (hvc1), about half the bytes of the H.264 file
 * at the same look: every iPhone and most Android phones play it, and a
 * browser that cannot skips to the H.264 <source> after it. On a weak hotel or
 * roaming connection the H.264 clip (~2.5 Mbps) stalled; this one (~1.3 Mbps)
 * keeps up. Built by scripts/encode-reel-hevc.mjs for every catalogue video.
 */
export function mobileHevcVideo(video: string): string {
  return video.replace(/^\/media\/video\/([^/]+)\.mp4$/, '/media/video/m/$1.hevc.mp4')
}
/**
 * The exact type of those twins: HEVC Main, level 3.1, the hvc1 tag (what
 * scripts/encode-reel-hevc.mjs writes for a 720x1280 30 fps clip). Chrome
 * refuses the bare 'codecs="hvc1"' and so never chose the smaller file even
 * where it can decode HEVC; it answers "probably" to the full string, as
 * Safari does.
 */
export const HEVC_SOURCE_TYPE = 'video/mp4; codecs="hvc1.1.6.L93.B0"'
/**
 * Desktop card version of the clips above: the 4:3 centre crop the tour card
 * shows, at most 960x720, 30 fps, about 2.5 Mbps, 10 seconds (or the window
 * the script's CUT gives a clip), about 3 MB.
 * The card played the original before (up to 57 MB, 18.5 Mbps, 120 fps),
 * which stalled on home broadband and was never cached at Netlify's edge.
 * Built by scripts/encode-card-clips.mjs for every catalogue video.
 */
export function cardVideo(video: string): string {
  return video.replace(/^\/media\/video\/([^/]+)\.mp4$/, '/media/video/c/$1.mp4')
}
/**
 * The first frame of the phone clip, so the still and the video are one shot:
 *   ffmpeg -i m/<id>.mp4 -frames:v 1 -vf "scale=in_color_matrix=bt709:
 *     in_range=tv:out_range=pc,format=bgra" -c:v libwebp -quality 80
 *     -compression_level 6 m/<id>.webp
 * Without the BT.709 matrix, libwebp reads the clip's colours as BT.601 and
 * the still's water is visibly a different colour from the clip it gives way to.
 */
export function videoPoster(video: string): string {
  return video.replace(/^\/media\/video\/([^/]+)\.mp4$/, '/media/video/m/$1.webp')
}
/**
 * The still a reel shows before its clip plays: the clip's own first frame,
 * or the catalogue image (at phone width through the image optimiser) when
 * the clip is stock footage of the activity rather than this place (see
 * Experience.genericClip). One rule for the reel's poster and for the tour
 * page's preload, so the two URLs are always the same request. Null for a
 * YouTube reel, which has no poster.
 */
export function reelPoster(exp: Pick<Experience, 'video' | 'genericClip' | 'image' | 'youtubeId'>): string | null {
  if (exp.youtubeId) return null
  return exp.video && !exp.genericClip ? videoPoster(exp.video) : `/_next/image?url=${encodeURIComponent(exp.image)}&w=750&q=70`
}

/**
 * ── DRAFT DETAIL CONTENT ────────────────────────────────────────────────
 * Every `about` / `ages` / `fitness` / `included` / `notIncluded` / `bring` /
 * `additionalInfo` block below is placeholder copy, written to be practically
 * true of each activity but NOT taken from an operator brief. What is and is
 * not in the price, the age floors, the weight limits and the weather-refund
 * terms are commercial facts only MAPL and the operator can confirm, so every
 * line needs verifying against the real product before a customer is shown it.
 */
/** A catalog entry as written below: its headline `price` is derived, never typed. */
type CatalogEntry = Omit<Experience, 'price'>

const CATALOG: CatalogEntry[] = [
  {
    id: 1,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "Dunn's River Falls Climb",
    // Collin, Nov 12 2026: priced by the zone he drives from, for 1 to 4
    // people, entrance fees included ("Ocho zone $190 ... Negril zone $400",
    // Runaway Bay / Discovery Bay corrected to $220), and "any additional
    // person is $50". Edited live in /admin/tour-rates.
    pricing: { mode: 'group', baseRate: 190, tierMax: 4, extraPerPerson: 50, zoneRates: { negril: 400, lucea: 300, montego_bay: 280, trelawny: 230, runaway_bay: 220, ocho_rios: 190 } },
    duration: "2 hrs at the falls",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '💧',
    image: '/media/img/11035880.jpg',
    video: VIDEOS.waterfall,
    about: "Six hundred feet of limestone terraces stepping down into the sea, climbed the way it has always been climbed: barefoot in a linked chain behind a guide who knows where the grip is. You go up through the cascades with rest stops in the pools cut into the rock, and there is a dry path beside the falls for anyone who would rather watch.",
    ages: "6 and up",
    fitness: 'A moderate climb over wet limestone terraces, roughly 45 minutes of continuous ascent with rest points. Guests link hands in a chain led by a guide. Not suitable for anyone with limited mobility, a heart condition, or in late pregnancy.',
    meetingPoint: 'Hotel pickup',
    fromHotel: "Allow about 3 hours from Ocho Rios or Runaway Bay, 5 to 6 from Rose Hall, 6 to 7 from the Hip Strip and west Montego Bay, and 8 to 10 from Negril.",
    included: [
      'Round-trip private transport from your hotel',
      'Park entry',
      'Licensed falls guide',
    ],
    notIncluded: [
      'Water shoe rental at the park',
      'Locker hire',
      'Food and drinks',
      'Gratuities',
    ],
    bring: [
      'Swimwear worn under your clothes',
      'Water shoes or secure sandals with a strap. Flip-flops will not hold on wet rock',
      'A towel and a change of clothes',
      'A waterproof phone case or a dry bag',
      'Sunscreen and a hat',
    ],
    additionalInfo: [
      'The climb runs rain or shine; heavy rainfall can close the falls, in which case you are refunded in full or rescheduled at no cost.',
      'Lockers are available at the park for a small fee, so bring as little as you can.',
      'Cameras are allowed on the climb, but you will need both hands for parts of it.',
    ],
    description: "Climb the 600-foot cascading falls hand-in-hand up the terraces, then cool off in the pools at the top. Jamaica's most famous natural attraction, done with a guide who knows the safe line.",
    tags: ["Waterfall", "Climbing", "Ocho Rios"],
    kind: 'single',
    comments: [],
  },
  {
    id: 2,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "Blue Hole & Secret Falls",
    // Collin, Nov 12 2026: priced by the zone he drives from, for 1 to 4
    // people, entrance fees included ("Ocho zone $190 ... Negril zone $400",
    // Runaway Bay / Discovery Bay corrected to $220), and "any additional
    // person is $50". Edited live in /admin/tour-rates.
    pricing: { mode: 'group', baseRate: 190, tierMax: 4, extraPerPerson: 50, zoneRates: { negril: 400, lucea: 300, montego_bay: 280, trelawny: 230, runaway_bay: 220, ocho_rios: 190 } },
    duration: "2 hrs at the falls",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '🌊',
    image: '/tours/waterfall.webp',
    video: VIDEOS.blueHole,
    about: "A chain of turquoise limestone pools stacked up a rainforest gorge. Your guide leads you pool to pool through jumps that start ankle-high and top out around twenty feet, a rope swing, a short cave you can swim into and a natural slide worn into the rock. Every jump is optional and there is a walk-down route past all of them.",
    ages: "8 and up",
    fitness: "Confident swimmers only: the pools are deep with no standing bottom. About an hour in and out of the water, with short scrambles over wet rock and timber ladders between pools. Comfortable for most active guests; not suitable with limited mobility, a heart condition, or in pregnancy.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 3 hours from Ocho Rios, 4 from Runaway Bay, 6 to 7 from Rose Hall, 6.5 to 8 from the Hip Strip and west Montego Bay, and 9 to 10 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "Blue Hole entry",
      "Licensed river guide",
      "Life vest",
    ],
    notIncluded: [
      "Water shoe rental at the gate",
      "Photos and video from the site photographer",
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "Swimwear worn under your clothes",
      "Water shoes or strapped sandals, as the rock is slick",
      "A towel and a dry change of clothes",
      "A waterproof phone case or a dry bag",
      "Small US cash for tips and photos",
    ],
    additionalInfo: [
      "Heavy rain upriver raises the water and can close the site, in which case you are rescheduled at no cost or refunded in full.",
      "Guides carry a dry bag between pools, but leave anything valuable in the vehicle.",
      "The jumps are graded low to high, so you can stop at whatever height you like.",
    ],
    description: "Swim, cliff-jump and rope-swing into turquoise limestone pools hidden in the rainforest. Quieter than Dunn's River and twice as wild.",
    tags: ["Cliff Jumping", "Rope Swing", "Rainforest"],
    kind: 'single',
    comments: [],
  },
  {
    id: 3,
    destination: "Falmouth",
    parish: "Trelawny",
    title: "Bamboo Rafting on the Martha Brae",
    // Collin, Nov 13 2026: "$100 per person" from Ocho Rios, Runaway/Discovery
    // Bay, Falmouth and Lucea, "$90 per person" from Montego Bay, "$150 per
    // person" from Negril. It was read as $100 for a party of up to 3.
    pricing: { mode: 'per_person', baseRate: 90, tierMax: 12, extraPerPerson: 90, zoneRates: { negril: 150, lucea: 100, montego_bay: 90, trelawny: 100, runaway_bay: 100, ocho_rios: 100 } },
    duration: "1.5 hrs at the river",
    rating: 0,
    reviews: 0,
    category: 'Nature',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #0D2B1B 0%, #1B5E3B 52%, #7B9E3B 100%)',
    emoji: '🎋',
    image: '/tours/bamboo-rafting.webp',
    video: VIDEOS.whiteRiver,
    about: "Three miles of the Martha Brae on a thirty-foot raft built by hand from bamboo, with a licensed captain standing at the bow and poling you down. Two guests to a raft on a cushioned seat, with a stop partway at a riverside bar and craft stalls before you drift on to the landing.",
    ages: "All ages",
    fitness: "Under-12s ride with an adult, and infants ride on a parent's lap. Easy. You are seated for the whole float; the only effort is stepping on and off the raft at the bank.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 2.5 to 3.5 hours from Montego Bay and Rose Hall, 4 to 5.5 from Ocho Rios, and 5.5 to 7.5 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "Raft village entry",
      "Private raft and licensed captain",
      "Life vests on request",
    ],
    notIncluded: [
      "Drinks at the riverside bar",
      "Craft market purchases",
      "Gratuity for your captain",
    ],
    bring: [
      "Sunscreen and a hat, as the river is open to the sun",
      "Sunglasses",
      "A camera or phone",
      "Small US cash for a drink, a craft or a tip",
      "A light layer in case of a shower",
    ],
    additionalInfo: [
      "You stay dry on the raft, and you can trail your feet in the water if you want to.",
      "Your captain will take photos of you along the way; a tip is customary rather than a fee.",
      "Rafts leave every few minutes, so there is rarely a wait at the village.",
    ],
    description: "Float three miles down the Martha Brae on a handcrafted 30-foot bamboo raft, poled by a licensed captain who has run this river for years.",
    tags: ["Rafting", "River", "Slow Travel"],
    kind: 'single',
    comments: [],
  },
  {
    id: 5,
    destination: "Negril",
    parish: "Westmoreland",
    title: "Rasta Cultural ATV Safari",
    // Per person. Collin, Nov 14 2026, asked whether three people pay $150
    // together or $150 each: "Yes each individual pays $150 per person", and
    // the same from every pickup area ("No all areas or the same that I
    // give"). His sheet: "$150, 1-3 per person, 4-more will pay $140 per
    // person"; his first rate covers 1 to 4 (Nov 13 2026), so $140 each
    // starts at 5. It had been sold as $150 for a party of up to 3: a couple
    // paid $192 against the $300 he is owed.
    pricing: { mode: 'per_person', baseRate: 150, tierMax: 4, extraPerPerson: 140 },
    duration: "3 hrs at the village",
    rating: 0,
    reviews: 0,
    category: 'Culture',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #1A2A00 0%, #3A5A00 52%, #7B9B1A 100%)',
    emoji: '🌿',
    image: '/tours/collins/rasta-safari-entrance.jpg',
    // The ATV on the river trail through the bush, the ride itself. The old
    // clip was a stock shot of a man with locs smoking in a forest: not the
    // tour, and not the note this brand strikes.
    video: VIDEOS.offRoad2,
    about: "About an hour and a quarter on the bush trails of Westmoreland on your own ATV, then up to a Rastafari community in the hills. You are walked through the herb garden and the way the food is grown, sit down to an ital tasting, and hear the history and the livity from the people living it, with drumming to finish.",
    ages: "16+ to drive, 8+ to ride",
    fitness: "Drivers need a valid driver's licence, passengers from 8 ride with an adult, and the community visit suits all ages. Moderate. Riding an ATV over rutted trail is physical on the arms and shoulders, and there is a short uphill walk into the community. Not suitable in pregnancy or with back or neck injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 5.5 to 6 hours from Negril or the Hip Strip and 6.5 to 7.5 from Rose Hall. From Ocho Rios or Runaway Bay it is an 8 to 12 hour day.",
    included: [
      "Round-trip private transport from your hotel",
      "Single-rider ATV, helmet and goggles",
      "Safety briefing and trail guide",
      "Community visit, ital tasting and drumming session",
    ],
    notIncluded: [
      "Alcohol",
      "Craft, herb and art purchases at the community",
      "Gratuities",
    ],
    bring: [
      "Closed-toe shoes you do not mind ruining",
      "Clothes that can take red mud",
      "Sunglasses or a bandana for the dust",
      "A change of clothes for the ride home",
      "Small US cash for crafts and tips",
    ],
    additionalInfo: [
      "You will get muddy. This is not a tour to do in white.",
      "Ital food is vegetarian and cooked without salt; tell us in advance about any allergies.",
      "Ask before photographing anyone in the community. The answer is usually yes, but the asking matters.",
    ],
    description: "Off-road through Jamaican bush on an ATV, then sit with a Rastafari community for ital food, drumming and the history in their own words.",
    tags: ["ATV", "Rastafari", "Culture"],
    kind: 'single',
    comments: [],
  },
  {
    id: 6,
    destination: "Hanover",
    parish: "Hanover",
    title: "ATV Off-Road Adventure",
    pricing: { mode: 'per_person', baseRate: 130, tierMax: 4, extraPerPerson: 125 },
    duration: "2 hrs at the park",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '🏍️',
    image: '/tours/atv.webp',
    video: VIDEOS.offRoad,
    about: "Two hours on the trails in Hanover: red mud, rutted farm tracks, a shallow river crossing and a few long open stretches where you can hold the throttle down. One guide rides ahead and another sweeps the back, and after the briefing and a practice loop you actually get to ride rather than trundle.",
    ages: "16+ to drive, 8+ to ride",
    fitness: "Drivers need a valid driver's licence, and passengers from 8 ride double with an adult. Moderate. Bracing a machine over rough ground works your arms, shoulders and legs. Not suitable in pregnancy or with back, neck or wrist injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 4 to 6 hours from Montego Bay and Rose Hall and 3 to 4.5 from Negril. From Ocho Rios it is a 7 to 10 hour day.",
    included: [
      "Round-trip private transport from your hotel",
      "ATV, helmet and goggles",
      "Safety briefing and practice loop",
      "Trail guides front and back",
    ],
    notIncluded: [
      "Photos and video from the trail photographer",
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "Closed-toe shoes you do not mind ruining",
      "Long trousers and socks",
      "Sunglasses or a bandana for the dust",
      "A change of clothes and a bag for the muddy set",
      "Small US cash for tips",
    ],
    additionalInfo: [
      "Riding is single-rider by default; doubling up can be arranged when you book.",
      "The trails run in light rain and are usually better for it. Lightning stops a ride, and you reschedule free or take a full refund.",
      "No alcohol before riding. Drivers who have been drinking are turned away and cannot be refunded.",
    ],
    description: "Rugged trails, red mud and open throttle through the hills of Hanover. Helmets, briefing and a guide who lets you actually ride.",
    tags: ["ATV", "Off-Road", "Mud"],
    kind: 'single',
    comments: [],
  },
  {
    id: 7,
    destination: "Hanover",
    parish: "Hanover",
    title: "Rainforest Zipline Adventure",
    pricing: { mode: 'per_person', baseRate: 120, tierMax: 4, extraPerPerson: 110 },
    // Collin, Nov 12 2026: "$120 per person however it have to be 2 or more persons".
    minGuests: 2,
    duration: "1 hr at the park",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '🌲',
    image: '/media/img/2041759.jpg',
    video: VIDEOS.zipline,
    about: "A course of ziplines strung between platforms across the rainforest canopy in Hanover, from short warm-up runs to a long, fast finale out over the valley. Certified guides clip you in at every platform and handle the braking, so the whole job is to sit back and look down.",
    ages: "8 and up",
    fitness: "Riders under 16 are accompanied on the course by an adult. Light to moderate. Stairs and short uphill walks between platforms, and you need to hold your own weight seated in a harness. Riders must be between 60 and 270 lbs. Not suitable in pregnancy or with shoulder or back injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 3.5 to 5 hours from Montego Bay (up to 6 from Rose Hall) and 2 to 3 from Negril. From Ocho Rios it is a 7 to 10 hour day.",
    included: [
      "Round-trip private transport from your hotel",
      "Every run on the course",
      "Harness, helmet and gloves",
      "Two certified canopy guides and a ground briefing",
    ],
    notIncluded: [
      "Course photos",
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "Closed-toe shoes, as sandals are refused at the course",
      "Trousers or shorts rather than a skirt, which the harness makes awkward",
      "A hair tie for long hair",
      "Insect repellent",
      "Small US cash for tips",
    ],
    additionalInfo: [
      "Loose items stay on the ground or in a zipped pocket. Guides cannot carry phones, hats or sunglasses for you.",
      "The course runs in light rain and closes for lightning; a closure means a free reschedule or a full refund.",
      "Guides shoot photos from the platforms and sell them as a set at the end.",
    ],
    description: "Soar the rainforest canopy on a series of ziplines, with the valley opening under your feet at every platform.",
    tags: ["Zipline", "Canopy", "Rainforest"],
    kind: 'single',
    comments: [],
  },
  {
    id: 8,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "Horseback Riding Trail",
    // Collin, Nov 13 2026, "Horseback Riding": $100 per person from every
    // area but Negril, which is $150 per person.
    pricing: { mode: 'per_person', baseRate: 100, tierMax: 12, extraPerPerson: 100, zoneRates: { negril: 150, lucea: 100, montego_bay: 100, trelawny: 100, runaway_bay: 100, ocho_rios: 100 } },
    duration: "2 hrs at the stable",
    rating: 0,
    reviews: 0,
    category: 'Nature',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #0D2B1B 0%, #1B5E3B 52%, #7B9E3B 100%)',
    emoji: '🐴',
    image: '/media/img/15477536.jpg',
    video: VIDEOS.horseback,
    about: "A ride out of a working stable through country lanes and cane fields to a stretch of open coast, on a horse matched to your experience. Grooms walk the line the whole way and the pace is a steady walk, with a trot on the flat if the group is up to it.",
    ages: "6 and up",
    fitness: "Under-8s are led on a rein by a groom. Light. No riding experience needed, but you must be able to mount from a block and sit for about an hour. Riders must be under 250 lbs. Not suitable in pregnancy or with back or hip injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 3 hours from Ocho Rios or Runaway Bay, 4.5 to 6 from Montego Bay and Rose Hall, and 7.5 to 9.5 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "A horse matched to your ability",
      "Helmet and riding briefing",
      "Groom-guides for the whole ride",
    ],
    notIncluded: [
      "Photos from the trail",
      "Drinks at the stable",
      "Gratuities for the grooms",
    ],
    bring: [
      "Long trousers or leggings, as shorts chafe on a saddle",
      "Closed-toe shoes, ideally with a small heel",
      "Sunscreen and a hat that fits under a helmet",
      "Insect repellent",
      "Small US cash for the grooms",
    ],
    additionalInfo: [
      "Tell us your riding experience when you book so the stable can pick the right horse.",
      "Rides go out mid-morning and late afternoon to stay out of the midday heat.",
      "Rain rarely stops a ride, but thunder does; you reschedule at no cost or take a full refund.",
    ],
    description: "A scenic ride through country trails and along the coast, at a pace that suits first-timers and confident riders alike.",
    tags: ["Horseback", "Trails", "Countryside"],
    kind: 'single',
    comments: [],
  },
  {
    id: 9,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "Horseback Ride 'n' Swim",
    // Collin, Nov 13 2026, "Horseback Riding": $100 per person from every
    // area but Negril, which is $150 per person.
    pricing: { mode: 'per_person', baseRate: 100, tierMax: 12, extraPerPerson: 100, zoneRates: { negril: 150, lucea: 100, montego_bay: 100, trelawny: 100, runaway_bay: 100, ocho_rios: 100 } },
    duration: "2 hrs at the stable",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '🏊',
    image: '/media/img/2612565.jpg',
    video: VIDEOS.beachSwim,
    // Collin, WhatsApp, Nov 15 2026: "Horseback riding is done in your
    // bathing suits water shoes thats all you need towel and a change of
    // clothes ... It's basically just riding one the beach then in the water
    // and they will always have a tour Guide along with them on the tour".
    // And on phones: "They are allowed to carry their phones at your own risk
    // has long at they can manage doing so". The listing had a trail leg
    // through the countryside and phones left with the ground crew.
    about: "A ride along the beach first, in your swimwear, then the part everyone comes for: your horse walks out into the Caribbean with you on its back. A tour guide is with you the whole way.",
    ages: "8 and up",
    fitness: "Swimmers only. Moderate. Around an hour in the saddle, then the swim bareback holding a strap. You must be comfortable in open water. Riders must be under 250 lbs. Not suitable in pregnancy or with back or hip injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 3 hours from Ocho Rios or Runaway Bay, 4.5 to 6 from Montego Bay and Rose Hall, and 7.5 to 9.5 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "A horse matched to your ability",
      "A riding briefing before you set off",
      "A tour guide with you on the beach and in the water",
    ],
    notIncluded: [
      "Photos from the beach photographer",
      "Drinks at the stable",
      "Gratuities for the grooms",
    ],
    bring: [
      "Your swimwear: you ride in it",
      "Water shoes",
      "A towel and a dry change of clothes",
      "Small US cash for the grooms",
    ],
    additionalInfo: [
      "You can carry your phone on the ride and into the water at your own risk, as long as you can manage it.",
      "The swim is called off when the sea is rough. You ride the beach and can come back for the swim at no cost.",
      "There are basic changing rooms at the stable.",
    ],
    description: "Ride down to the water, then swim your horse bareback through the Caribbean. The photo everyone comes home with.",
    tags: ["Horseback", "Ocean Swim", "Beach"],
    kind: 'single',
    comments: [],
  },
  {
    id: 10,
    destination: "Montego Bay",
    parish: "St. James",
    title: "Jet Ski the Caribbean",
    // Per person, the same from every area (Collin, Nov 14 2026, with the
    // Rasta ATV Safari above): "$130, 1-3 per person, 4-more will pay $100
    // per person" on his sheet. The first rate covers 1 to 4, so five or more
    // pay $100 each, which comes to less in total than four ($500 against
    // $520). That is his two rates, not a slip.
    pricing: { mode: 'per_person', baseRate: 130, tierMax: 4, extraPerPerson: 100 },
    duration: "1 hr at the beach",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '🌊',
    image: '/tours/collins/jet-ski-beach.jpg',
    video: VIDEOS.jetSki,
    // Whether each paying guest gets a ski, or two share one, is not confirmed by Collin (asked Nov 14 2026).
    // The listing promised both ("your own machine", and "one ski carries two, book two if you both want to
    // drive") when the price was for the party; with every guest paying it says neither until he answers.
    about: "A briefing on the sand, then thirty minutes of open Caribbean off Montego Bay. You ride inside a marked area with a guide on the water, out past the swim zone where there is finally room to open it up.",
    ages: "18+ to drive, 12+ to ride",
    fitness: "Drivers need photo ID, and passengers from 12 ride behind an adult. Light to moderate. You need to be able to climb back on from deep water if you come off. Not suitable in pregnancy or with back or neck injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 2 to 3 hours from Montego Bay and Rose Hall, 4 to 6 from Negril, and 4.5 to 6.5 from Ocho Rios (3 to 4.5 from Runaway Bay).",
    included: [
      "Round-trip private transport from your hotel",
      "Jet ski hire and fuel for the ride",
      "Life vest and safety briefing",
      "Guide on the water",
    ],
    notIncluded: [
      "Photos and video",
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "Swimwear and a rash guard if you burn easily",
      "A towel and a dry change of clothes",
      "Reef-safe sunscreen",
      "Sunglasses with a strap, or none at all",
      "Photo ID for the driver",
    ],
    additionalInfo: [
      "A ski carries up to two people: one drives and one rides behind.",
      "Rides are called off in rough water or under a small-craft warning, with a free reschedule or a full refund.",
      "No alcohol before riding.",
    ],
    description: "Open water, full throttle. A powerful jet ski and a stretch of Caribbean blue with nothing in your way.",
    tags: ["Jet Ski", "Speed", "Sea"],
    kind: 'single',
    comments: [],
  },
  {
    id: 11,
    destination: "Montego Bay",
    parish: "St. James",
    title: "Parasailing Over the Bay",
    // Per person, the same from every area (Collin, Nov 14 2026, with the
    // Rasta ATV Safari above): "$120, 1-3 per person, 4-more will pay $90 per
    // person" on his sheet. The first rate covers 1 to 4, so five or more pay
    // $90 each, less in total than four ($450 against $480), as on the jet ski.
    pricing: { mode: 'per_person', baseRate: 120, tierMax: 4, extraPerPerson: 90 },
    duration: "1 hr on the boat",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '🪂',
    image: '/media/img/4605351.jpg',
    video: VIDEOS.parasail,
    about: "Out from the beach on the boat, clipped into the harness on the flight deck, and winched up several hundred feet above Montego Bay with the coastline opening under your feet. You lift off dry and land dry unless you ask for a dip. The hour covers the boat trip out and back; the flight itself is ten to fifteen minutes.",
    ages: "6 and up",
    fitness: "Under-16s fly in tandem with an adult. Light. You are seated in a harness for the whole flight. Combined tandem weight must be between 90 and 375 lbs. Not suitable in pregnancy or with heart, back or neck conditions.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 1.5 hours from hotels near the Hip Strip, 2 to 3 from Rose Hall, and 4 to 5 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "Boat ride out and back",
      "Flight with parachute, harness and life vest",
      "Crew and pre-flight briefing",
    ],
    notIncluded: [
      "Onboard photos and video",
      "Drinks on the boat",
      "Gratuities",
    ],
    bring: [
      "Swimwear under light clothes",
      "A towel",
      "Sunscreen and a hat for the boat",
      "Sunglasses with a strap",
      "Small US cash for tips",
    ],
    additionalInfo: [
      "You fly one or two at a time while the rest of your party watches from the boat, so everyone books the same hour.",
      "Wind decides everything. Too much or too little and the flight moves to another slot or is refunded in full.",
      "Ask the crew for a dip on the way down if you want to finish wet.",
    ],
    description: "Lifted above the turquoise from the deck of the boat, with the whole coastline laid out beneath you.",
    tags: ["Parasailing", "Views", "Sea"],
    kind: 'single',
    comments: [],
  },
  {
    id: 12,
    destination: "Montego Bay",
    parish: "St. James",
    // Collin, Oct 5 2026: his clear kayak is a drone photoshoot, not a reef
    // paddle (his own page sells "Clear Kayak Drone Photoshoot"). The old
    // reef-tour URL redirects here (next.config.mjs). It was listed as a river
    // shoot until he said where and what on Nov 14 2026: "Photoshoot is done
    // in the sea 25 or more edit pictures 3 videos with song of choice". On
    // Nov 15 2026 he said the rest: "Beach in Montego Bay no special beach",
    // "Shoot take 30-35 minutes", "1-2 days time for pictures". The duration
    // stays "1 hr" (his sheet's hour, which a 30 to 35 minute shoot with the
    // set-up fits), because the daily 8-hour cap reads that number; the
    // shoot's own length is in `about`.
    title: "Clear Kayak Drone Photoshoot",
    // Collin, Nov 12 2026: "This price is per person". The sheet's "$180 1-3"
    // for the kayak is per head ($160 each from 4), not a party rate.
    pricing: { mode: 'per_person', baseRate: 180, tierMax: 4, extraPerPerson: 160 },
    duration: "1 hr at the beach",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '🛶',
    // A frame of its clip, turned on its side so the whole kayak fits 4:3.
    image: '/media/img/clear-kayak-lounge.jpg',
    video: VIDEOS.clearKayak,
    about: "A photoshoot in a see-through kayak on the sea, off a beach in Montego Bay. The shoot itself takes 30 to 35 minutes: you float while the drone shoots from above, so the pictures show you, the kayak and the water under it. Within 1 to 2 days you have 25 or more edited photos and three videos set to a song you choose.",
    ages: "6 and up",
    fitness: "Under-12s share the kayak with an adult. Light. You sit or lie back in the kayak on calm water, so no kayaking experience is needed, and life vests are provided.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 2 to 4 hours from Montego Bay and Rose Hall, and longer from Negril or Ocho Rios.",
    included: [
      "Round-trip private transport from your hotel",
      "Clear kayak and life vest",
      "25 or more edited photos and 3 videos, set to a song you choose",
    ],
    notIncluded: [
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "Swimwear or an outfit you would like to be photographed in",
      "A towel and a dry change of clothes",
      "Sunscreen, a hat and sunglasses",
      "A waterproof phone case",
    ],
    additionalInfo: [
      "Morning slots usually have the calmest water and the softest light.",
      "Your edited photos and videos arrive within 1 to 2 days of the shoot.",
      "Drones cannot fly in strong wind or heavy rain, so a shoot called off for weather is rescheduled free or refunded in full.",
      "Tell your guide if anyone in your party would rather not be filmed.",
    ],
    description: "Float a crystal-clear kayak on the sea while a drone shoots from above, and go home with edited photos and videos of your own.",
    tags: ["Clear Kayak", "Photoshoot", "Drone"],
    kind: 'single',
    comments: [],
  },
  {
    id: 13,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "River Tubing",
    pricing: { mode: 'per_person', baseRate: 100, tierMax: 4, extraPerPerson: 80 },
    duration: "1.5 hrs at the river",
    rating: 0,
    reviews: 0,
    category: 'Nature',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #0D2B1B 0%, #1B5E3B 52%, #7B9E3B 100%)',
    emoji: '🛟',
    image: '/media/img/1305095.jpg',
    video: VIDEOS.river,
    about: "In at the top of the run, out at the bottom, and forty-five minutes to an hour of cool river in between. The current does the work through easy rapids and long slow pools, with guides tubing alongside to keep you off the rocks and hold the group together.",
    ages: "6 and up",
    fitness: "Under-12s tube with an adult alongside. Light. You float, and the only walking is a short path down to the entry point and back up from the exit. Life vests are worn throughout, so water confidence is enough.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 2 hours from Ocho Rios, 3 from Runaway Bay, 5 to 6 from Montego Bay and Rose Hall, and 8 to 10 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "River entry",
      "Tube and life vest",
      "River guides on the water",
    ],
    notIncluded: [
      "Water shoe rental",
      "Food and drinks",
      "Photos",
      "Gratuities",
    ],
    bring: [
      "Swimwear worn under your clothes",
      "Water shoes or strapped sandals",
      "A towel and a dry change of clothes",
      "A dry bag or waterproof phone case",
      "Sunscreen",
    ],
    additionalInfo: [
      "The river runs cold in the shade, so a rash guard is welcome on a cloudy day.",
      "High water after heavy rain closes the run; you reschedule at no cost or take a full refund.",
      "Leave anything you cannot afford to lose in the vehicle.",
    ],
    description: "Drop into the current on a tube and let the river do the work. Easy, cold, and the best kind of lazy.",
    tags: ["Tubing", "River", "Easy"],
    kind: 'single',
    comments: [],
  },
  {
    id: 14,
    destination: "Negril",
    parish: "Westmoreland",
    title: "Rick's Cafe Cliff Diving & Sunset",
    // Sold from the west only (owner, Nov 16 2026). Collin, Nov 16: from the
    // Ocho Rios side this is a Seven Mile Beach + Rick's Cafe day trip at $90
    // (Ocho Rios), $80 (Runaway Bay) and $65 (Falmouth) per person, 4 or more,
    // which the old $200 for up to 4 from every area sold below. Those areas
    // stay off until he confirms the trip and the western price. tierMax 5 keeps
    // every party at the old card's price ($200 for 1 to 4 and $40 a person for
    // the whole group from 5, so five also paid $200): by area, the extra $40 is
    // for each guest past tierMax, and past 4 it would have charged 5+ $40 more.
    pricing: { mode: 'group', baseRate: 200, tierMax: 5, extraPerPerson: 40, zoneRates: { negril: 200, lucea: 200, montego_bay: 200 } },
    duration: "3 hrs at Rick's",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '🌅',
    image: '/tours/ricks-cafe-sunset.webp',
    // Collin's clip of Rick's itself: jumps off the terrace ledge, then the
    // high platform and the splash in the cove. It is this place, so the
    // reel opens on the clip's own first frame (no genericClip).
    video: VIDEOS.ricksCafe,
    about: "The drive out to the Negril cliffs for late afternoon, a table at Rick's while the divers work the ledge and the local pros go off the tree above it, and the sun dropping straight into the sea in front of you. Jump from the low ledge yourself if you want to. Plenty of people come purely to watch.",
    ages: "All ages, jumping 16+",
    fitness: "Cliff jumping is for ages 16 and up and is done under the venue's own rules. Light unless you jump, with steps down to the water and back up. Jumping is for strong swimmers only.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 3.5 to 4 hours from Negril, and 6 to 7 from Montego Bay and Rose Hall (back about 9pm in winter and 10pm in summer).",
    included: [
      "Round-trip private transport from your hotel",
      "Rick's Cafe entry",
      "Your MAPL host for the evening",
    ],
    notIncluded: [
      "Food and drinks at Rick's, which runs on a tab",
      "Photos from the house photographer",
      "Gratuities",
    ],
    bring: [
      "Swimwear under your clothes if you plan to jump",
      "A towel",
      "US cash or a card for the bar",
      "A light layer for the drive back after dark",
      "A camera, because the sunset is the whole point",
    ],
    additionalInfo: [
      "Rick's fills up in the hour before sunset, so we time the pickup to get you a table before the rush.",
      "Nobody is pushed to jump. The low ledge is around 10 feet and the high one around 35.",
      "The whole evening is built around sunset, so pickup time shifts through the year and we confirm it the day before.",
    ],
    description: "The legendary Negril cliffs: jump if you dare, or hold a drink and watch the divers while the sun drops into the sea.",
    tags: ["Cliff Diving", "Sunset", "Negril"],
    kind: 'single',
    comments: [],
  },
  {
    id: 15,
    destination: "Nine Mile",
    parish: "St. Ann",
    title: "Bob Marley Nine Mile Pilgrimage",
    pricing: { mode: 'group', baseRate: 360, tierMax: 4, extraPerPerson: 100 },
    duration: "Full day",
    rating: 0,
    reviews: 0,
    category: 'Culture',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #1A2A00 0%, #3A5A00 52%, #7B9B1A 100%)',
    emoji: '🎵',
    // The real Nine Mile Trading Post (Marley's face on the orange gable),
    // self-hosted from Collins's TripAdvisor listing so nothing hotlinks.
    image: '/tours/nine-mile-trading-post.jpg',
    video: VIDEOS.culture,
    about: "Up into the hills of St. Ann to the village where Robert Nesta Marley was born, guided by people from Nine Mile. You see the one-room house, the rock he sang about, and the mausoleum where he and his mother rest. The drive is half the day and half the point: deep country, mountain roads and the Jamaica most visitors never leave the coast to find.",
    ages: "All ages",
    fitness: "It is a long day in a vehicle, so think it through for very young children. Light. Some walking on uneven ground and a flight of steps up to the mausoleum.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 4 to 5 hours from Ocho Rios or Runaway Bay, 6 to 7 from Montego Bay and Rose Hall, and 9 to 10 from Negril, with about an hour at Nine Mile itself and a lunch stop on the way back.",
    included: [
      "Round-trip private transport from your hotel",
      "Nine Mile entry",
      "Village guide",
      "Bottled water for the drive",
    ],
    notIncluded: [
      "Lunch",
      "Craft and record purchases in the village",
      "Gratuities for your guide and driver",
    ],
    bring: [
      "Comfortable shoes for uneven ground",
      "A light jacket, as the hills are cooler than the coast",
      "US cash for lunch, crafts and tips",
      "Sunscreen and a hat",
      "A camera",
    ],
    additionalInfo: [
      "Photography is welcome around the site but not inside the mausoleum, and hats come off at the door.",
      "Dress as you would for anywhere that matters to people. This is a burial place as much as a museum.",
      "We stop for lunch at a local spot on the way back; tell us in advance about any dietary needs.",
    ],
    description: "Up into the hills of St. Ann to the house where Robert Nesta Marley was born and the mausoleum where he rests, told by guides from the village.",
    tags: ["Bob Marley", "Heritage", "Nine Mile"],
    kind: 'single',
    comments: [],
  },
  {
    id: 23,
    destination: "Falmouth",
    parish: "Trelawny",
    title: "Luminous Lagoon Night Boat Ride",
    // Per person by pickup area (Collin, Dec 17 2026, asked whether the price
    // depends on location: "From Negril it would be 80 per person / Ocho 70 /
    // Montego Bay 60 / Lucea $70"). He gave no Falmouth or Runaway Bay rate;
    // the owner keeps the first figure there ("Keep $65 there"). It was $65
    // from every area for a few hours that day.
    pricing: { mode: 'per_person', baseRate: 60, tierMax: 12, extraPerPerson: 60, zoneRates: { negril: 80, lucea: 70, montego_bay: 60, trelawny: 65, runaway_bay: 65, ocho_rios: 70 } },
    duration: "1 hr at the lagoon",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #000B2E 0%, #001A5C 52%, #0040A0 100%)',
    emoji: '✨',
    image: '/tours/collins/luminous-lagoon.jpg',
    video: VIDEOS.luminousLagoon,
    about: "After dark, a boat takes you out onto the lagoon at Falmouth, where the water holds millions of tiny living lights. Anything that stirs it makes it glow: your hand, the wake behind the boat, a fish passing underneath. Slip in if you like, and the light follows every move.",
    ages: "All ages",
    fitness: "Easy. You are seated on the boat, and getting into the water is your choice, so only do it if you are a comfortable swimmer. Children go with an adult.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 2.5 to 3 hours from Montego Bay and Rose Hall, 4 to 5 from Ocho Rios, and 5 to 6.5 from Negril.",
    included: [
      "Round-trip private transport from your hotel",
      "Boat ride on the Luminous Lagoon",
    ],
    notIncluded: [
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "A swimsuit and a towel, if you want to get in",
      "A dry change of clothes",
      "Insect repellent for the evening",
      "Small US cash for tips",
    ],
    additionalInfo: [
      "The boat goes out after dark. We confirm your pickup time the day before.",
      "The glow is natural. It shows best on a dark night and can be fainter around a full moon or after heavy rain.",
    ],
    description: "Ride out after dark and watch the water light up electric blue every time it moves.",
    tags: ["Night Tour", "Boat Ride", "Glowing Water"],
    kind: 'single',
    comments: [],
  },
  {
    id: 16,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "Tubing + Clear Kayak Combo",
    pricing: { mode: 'per_person', baseRate: 280, tierMax: 4, extraPerPerson: 280 },
    duration: "Full day",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '🛶',
    image: '/media/img/4511090.jpg',
    video: VIDEOS.tubing,
    about: "Two of the calmest ways to spend a day on the water, back to back. The river first, floating down on a tube with the current doing the work, then out in a clear kayak on calm water. Transport between the two and a break in the middle are built into the day.",
    ages: "6 and up",
    fitness: "Under-12s tube and kayak with an adult. Light. Flat water on both legs, short walks at each entry point, and life vests worn throughout. Water confidence is enough.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 6 to 9 hours from Montego Bay, Rose Hall or Ocho Rios, and 9 to 13 from Negril. The river is near Ocho Rios and the kayak is in Montego Bay.",
    included: [
      "Round-trip private transport from your hotel and between both sites",
      "River entry, tube and life vest",
      "Clear kayak and life vest",
      "River guides",
    ],
    notIncluded: [
      "Water shoe rental",
      "Lunch and drinks",
      "Photos",
      "Gratuities",
    ],
    bring: [
      "Swimwear worn under your clothes",
      "Water shoes or strapped sandals",
      "Two towels and a dry change of clothes",
      "Sunscreen and a hat",
      "A dry bag or waterproof phone case",
    ],
    additionalInfo: [
      "We usually tube first and kayak after, but the order flips to follow the water and the weather.",
      "There is a break between the two with time to buy lunch, which is not included.",
      "If conditions close one half, that half is rescheduled free or refunded in full.",
    ],
    description: "A lazy river tube run, then a clear kayak on calm water. Two of the calmest ways to spend a day on the water.",
    tags: ["Combo", "Tubing", "Kayak"],
    kind: 'package',
    includes: [13, 12],
    comments: [],
  },
  {
    id: 17,
    destination: "Montego Bay",
    parish: "St. James",
    title: "Bamboo Raft + Clear Kayak + Drone Photos",
    pricing: { mode: 'per_person', baseRate: 260, tierMax: 4, extraPerPerson: 260 },
    duration: "Half day",
    rating: 0,
    reviews: 0,
    category: 'Water',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #002B5B 0%, #0066A0 52%, #00B4D8 100%)',
    emoji: '📸',
    // Pexels photo 19357947, the two women of its clip (see VIDEOS). It
    // showed sit-on-top sea kayaks (7763506.jpg) until Oct 5 2026.
    image: '/media/img/clear-kayak-pair.jpg',
    video: VIDEOS.clearKayakPair,
    about: "A raft down the river, then a photoshoot in a clear kayak on calm water with a drone overhead, so you go home with footage of your own day rather than stock. The edited photos and videos arrive within 1 to 2 days.",
    ages: "6 and up",
    fitness: "Under-12s raft and paddle with an adult. Light throughout. Seated on the raft, flat water in the kayak, and short walks at each entry point.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 3 to 5 hours from Montego Bay (up to 6 from Rose Hall), 5 to 7.5 from Negril, and 6 to 10 from Ocho Rios.",
    included: [
      "Round-trip private transport from your hotel and between both sites",
      "Private bamboo raft and licensed captain",
      "Clear kayak and life vest",
      "Drone operator, with edited video and stills delivered by link",
    ],
    notIncluded: [
      "Riverside bar drinks and lunch",
      "Gratuities for your captain and guides",
    ],
    bring: [
      "Swimwear worn under your clothes",
      "A towel and a dry change of clothes",
      "Sunscreen, a hat and sunglasses with a strap",
      "Something you would happily be filmed in",
      "Small US cash for drinks and tips",
    ],
    additionalInfo: [
      "Your edited photos and videos arrive within 1 to 2 days of the shoot.",
      "Drones cannot fly in strong wind or heavy rain. If the aerial half is grounded we reshoot it at no cost.",
      "Tell the operator if anyone in your party would rather not be filmed.",
    ],
    description: "Raft the river, then float a clear kayak while a drone films you from above.",
    tags: ["Combo", "Rafting", "Drone"],
    kind: 'package',
    includes: [3, 12],
    comments: [],
  },
  {
    id: 18,
    destination: "Ocho Rios",
    parish: "St. Ann",
    title: "Dunn's River + Blue Hole",
    // Collin, Nov 12 2026: the same zone rate as either falls on its own, plus
    // $30 for every guest (the second site's entry; both are in the same area,
    // so no more driving), extra guests past 4 included: $50 + $30 each.
    pricing: { mode: 'group', baseRate: 190, tierMax: 4, extraPerPerson: 50, perPersonAddon: 30, zoneRates: { negril: 400, lucea: 300, montego_bay: 280, trelawny: 230, runaway_bay: 220, ocho_rios: 190 } },
    duration: "Full day",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '💦',
    image: '/media/img/189708.jpg',
    video: VIDEOS.waterfall2,
    about: "Both of Jamaica's headline waterfalls in one day. Climb the terraces of Dunn's River hand-in-hand to the top in the morning, then out to the Blue Hole in the afternoon for the pools, the rope swing and the jumps. One driver, both parks, no dead time in between.",
    ages: "8 and up",
    fitness: "Confident swimmers only, and the age floor is set by the Blue Hole. Moderate to demanding. Two climbs over wet rock in one day and roughly two hours in the water in total. Not suitable with limited mobility, a heart condition, or in pregnancy.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 5 to 6 hours from Ocho Rios with the lunch stop and 7 to 9 from Montego Bay and Rose Hall. From Negril it would be a 10 to 14 hour day, so we do not recommend it.",
    included: [
      "Round-trip private transport from your hotel and between both sites",
      "Dunn's River and Blue Hole entry",
      "A licensed guide at each falls",
      "Life vest at the Blue Hole",
    ],
    notIncluded: [
      "Water shoe rental and locker hire",
      "Site photographers at either park",
      "Lunch and drinks",
      "Gratuities",
    ],
    bring: [
      "Swimwear worn under your clothes",
      "Water shoes or strapped sandals with grip",
      "Two towels and a dry change of clothes",
      "A dry bag or waterproof phone case",
      "Sunscreen, a hat and small US cash",
    ],
    additionalInfo: [
      "Dunn's River runs first to stay ahead of the cruise-ship crowds, so pickups are early.",
      "Heavy rain can close either site. Whichever half is lost is rescheduled free or refunded.",
      "There is a lunch stop between the two, and food is not included.",
    ],
    description: "Both of Jamaica's headline waterfalls in one day: climb Dunn's River in the morning, jump the Blue Hole in the afternoon.",
    tags: ["Combo", "Waterfalls", "Best Value"],
    kind: 'package',
    includes: [1, 2],
    comments: [],
  },
  {
    id: 19,
    destination: "Hanover",
    parish: "Hanover",
    title: "Zipline + ATV",
    pricing: { mode: 'per_person', baseRate: 235, tierMax: 4, extraPerPerson: 235 },
    duration: "Full day",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '⚡',
    image: '/media/img/5976872.jpg',
    video: VIDEOS.offRoad2,
    about: "The full adrenaline day. Fly the canopy first on a course of ziplines out over the valley, then swap the harness for a helmet and take an ATV onto the mud trails in Hanover. Same base, same guides, straight from one to the other.",
    ages: "8+ zipline, 16+ to drive",
    fitness: "ATV drivers need a valid driver's licence, and younger riders go double with an adult. Moderate. Stairs and short climbs between zipline platforms, then a physical hour on a machine over rough ground. Zipline riders must be between 60 and 270 lbs. Not suitable in pregnancy or with back, neck or shoulder injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow about 3 to 4 hours from Negril, 4.5 to 7 from Montego Bay and Rose Hall, and 7.5 to 11 from Ocho Rios.",
    included: [
      "Round-trip private transport from your hotel",
      "Full zipline course with harness, helmet and gloves",
      "ATV with helmet and goggles",
      "Certified canopy guides and trail guides",
      "Safety briefing for both",
    ],
    notIncluded: [
      "Photos and video from either course",
      "Food and drinks",
      "Gratuities",
    ],
    bring: [
      "Closed-toe shoes you do not mind muddying",
      "Trousers or shorts rather than a skirt, which the harness will not allow",
      "Sunglasses or a bandana for trail dust",
      "A change of clothes and a bag for the muddy set",
      "Small US cash for tips",
    ],
    additionalInfo: [
      "Zipline first, ATV second. Better to be muddy at the end of the day than in the harness.",
      "Nothing loose goes on the canopy course, so phones, hats and sunglasses stay behind or in a zipped pocket.",
      "Lightning stops both, and a closure means a free reschedule or a full refund.",
    ],
    description: "Fly the canopy on a zipline, then hit the mud trails on an ATV. The full adrenaline day.",
    tags: ["Combo", "Zipline", "ATV"],
    kind: 'package',
    includes: [7, 6],
    comments: [],
  },
  {
    id: 21,
    destination: "Hanover",
    parish: "Hanover",
    title: "Bamboo Rafting + Zipline",
    pricing: { mode: 'per_person', baseRate: 210, tierMax: 4, extraPerPerson: 210 },
    duration: "Full day",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '🎋',
    image: '/media/img/11820457.jpg',
    video: VIDEOS.raftZip,
    about: "Starts gentle, ends loud. Three miles of the Martha Brae on a hand-built bamboo raft with a captain poling you down, then up into the hills to run the zipline course out over the rainforest canopy.",
    ages: "All ages, zipline 8+",
    fitness: "Zipline riders under 16 are accompanied on the course. Light on the river and moderate on the canopy, with stairs and short climbs between platforms and your own weight held in a harness. Zipline riders must be between 60 and 270 lbs.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 6 to 9 hours from Montego Bay and Rose Hall, 7 to 9 from Negril, and 8 to 13 from Ocho Rios.",
    included: [
      "Round-trip private transport from your hotel and between both sites",
      "Raft village entry, private raft and licensed captain",
      "Full zipline course with harness, helmet and gloves",
      "Certified canopy guides",
    ],
    notIncluded: [
      "Riverside bar drinks and lunch",
      "Course photos",
      "Gratuities",
    ],
    bring: [
      "Closed-toe shoes, as sandals are refused at the zipline course",
      "Trousers or shorts rather than a skirt",
      "Sunscreen and a hat for the open river",
      "A hair tie for long hair",
      "Small US cash for drinks and tips",
    ],
    additionalInfo: [
      "River first and canopy after, though the order flips if the zipline slot moves.",
      "Loose items cannot go on the course, so pack light for the whole day.",
      "Either half closed by weather is rescheduled free or refunded in full.",
    ],
    description: "The river first, the canopy after. A full day that starts gentle and ends loud.",
    tags: ["Combo", "Rafting", "Zipline"],
    kind: 'package',
    includes: [3, 7],
    comments: [],
  },
  {
    id: 22,
    destination: "Hanover",
    parish: "Hanover",
    title: "Triple Pack: ATV + Zipline + Rick's Cafe",
    pricing: { mode: 'per_person', baseRate: 250, tierMax: 4, extraPerPerson: 250 },
    duration: "Full day",
    rating: 0,
    reviews: 0,
    category: 'Adventure',
    creator: 'mapltours',
    followers: '',
    gradient: 'linear-gradient(170deg, #3D0A00 0%, #8B1A00 52%, #D4521A 100%)',
    emoji: '🔥',
    image: '/tours/collins/ricks-cafe-cove.jpg',
    video: VIDEOS.cliffSunset,
    about: "The whole island in a day. Mud trails on an ATV in the morning, the rainforest zipline course after, then the drive west to the Negril cliffs to finish at Rick's Cafe with the divers going off the ledge and the sun dropping into the sea.",
    ages: "8+ zipline, 16+ to drive",
    fitness: "ATV drivers need a valid driver's licence, and cliff jumping at Rick's is 16 and up. Demanding as a full day: a physical hour on an ATV, stairs and climbs on the canopy course, and several hours of driving. Zipline riders must be between 60 and 270 lbs. Not suitable in pregnancy or with back, neck or shoulder injuries.",
    meetingPoint: "Hotel pickup",
    fromHotel: "Allow 9 to 11 hours from Negril and 11.5 to 14 from Montego Bay and Rose Hall, back in Montego Bay about 9pm in winter and 10pm in summer. From Ocho Rios or Runaway Bay it would be a 15 to 16 hour day, so we do not recommend it.",
    included: [
      "Round-trip private transport for the whole day, including the run out to Negril",
      "ATV with helmet, goggles and trail guides",
      "Full zipline course with harness, helmet, gloves and certified guides",
      "Rick's Cafe entry",
      "Bottled water through the day",
    ],
    notIncluded: [
      "Food and drinks, including your tab at Rick's",
      "Photos at any of the three",
      "Gratuities",
    ],
    bring: [
      "Closed-toe shoes for the ATV and the canopy",
      "A full change of clothes, since you are muddy by mid-morning",
      "Swimwear under your clothes if you plan to jump at Rick's",
      "A towel, sunscreen and a hat",
      "A light layer and US cash or a card for the evening",
    ],
    additionalInfo: [
      "A long day that finishes after dark at Rick's. Pickup time depends on your hotel and the season, and we confirm it the day before.",
      "The day is built around sunset at Rick's, so exact timings shift through the year and we confirm them the day before.",
      "If weather closes one of the three, that leg is rescheduled free or refunded.",
    ],
    description: "Three of the island's best in one day: ATV trails, rainforest zipline, and sunset at Rick's Cafe.",
    tags: ["Combo", "ATV", "Zipline", "Rick's Cafe"],
    kind: 'package',
    includes: [6, 7, 14],
    comments: [],
  },
]

/**
 * The live catalog: the entries above with the rate cards published from
 * /admin/tour-rates applied (lib/tour-rates.snapshot.json, written by
 * scripts/snapshot-tour-rates.mjs at the start of each deploy), and every
 * headline price worked out from the result. A card that does not validate
 * throws here, so a bad card fails the deploy instead of selling at a wrong
 * price; the deploy already live keeps serving.
 */
export const experiences: Experience[] = CATALOG.map((e) => ({ ...e, price: 0 }))
applyRateCards(experiences, rateSnapshot.cards)
for (const e of experiences) e.price = tourPrice(e.pricing, 1)

/** The catalog's own card for a tour, before any published change: what "back to the default" restores. */
export function defaultRateCard(id: number): RateCard | null {
  const e = CATALOG.find((x) => x.id === id)
  return e ? { pricing: e.pricing, minGuests: e.minGuests ?? 1 } : null
}

/**
 * When this deploy published its rate cards and the newest change among them;
 * both null for a build that published none (a local build, the catalog's
 * defaults). /admin/tour-rates compares them with what is saved to say
 * whether a change is live yet.
 */
export const RATES_PUBLISHED: { snapshotAt: string | null; latestChange: string | null } = {
  snapshotAt: rateSnapshot.snapshotAt,
  latestChange: rateSnapshot.latestChange,
}

/**
 * Destinations where Collins actually runs tours, derived from the catalog
 * so the "Popular destinations" surfaces can never drift from what is
 * bookable. Ordered by how many tours each destination has.
 */
export const TOUR_DESTINATIONS: { name: string; parish: string; count: number }[] = (() => {
  const seen = new Map<string, { name: string; parish: string; count: number }>()
  for (const e of experiences) {
    if (isTourPaused(e.id)) continue
    const cur = seen.get(e.destination)
    if (cur) cur.count += 1
    else seen.set(e.destination, { name: e.destination, parish: e.parish, count: 1 })
  }
  return Array.from(seen.values()).sort((a, b) => b.count - a.count)
})()

/**
 * Everything a guest can assemble themselves: reels, explore, day builder.
 * A paused tour (lib/tour-pause) is not among them: it keeps its page, but
 * no list a guest browses offers it.
 */
export const singleExperiences = experiences.filter((e) => e.kind === 'single' && !isTourPaused(e.id))

/** Ready-made combo days, sold whole from their own home-page section. Paused ones left out, as above. */
export const packageExperiences = experiences.filter((e) => e.kind === 'package' && !isTourPaused(e.id))

/**
 * Ids that would double-book if these two products shared a cart: a package
 * against its own components, or a component against a package containing it.
 */
/**
 * Largest party the rate card is written for.
 *
 * Derived from pricing rather than stored, so it can never drift from what a
 * booking actually costs. A group tour is capped at `tierMax`; a per-person
 * tour has no inherent ceiling in the rate card, so it returns null and the
 * detail page simply omits the line instead of asserting a limit we do not have.
 */
export function maxGroupSize(exp: Experience): number | null {
  return exp.pricing.mode === 'group' ? exp.pricing.tierMax : null
}

export function conflictingIds(exp: Experience): number[] {
  if (exp.kind === 'package') return exp.includes ?? []
  return packageExperiences
    .filter((p) => (p.includes ?? []).includes(exp.id))
    .map((p) => p.id)
}
