import { experiences as catalog, slugify, priceUnitLabel, placeLabel, isZonePriced, isPerPersonByArea, zonePrices, type Experience } from '@/lib/experiences'
import { isTourPaused } from '@/lib/tour-pause'
import { TOUR_ZONE_LABEL } from '@/lib/tour-zones'
import {
  DESTINATIONS,
  ZONES,
  getTransferPrice,
  reopensAhead,
  ROUND_TRIP_DISCOUNT,
  type TransferZone,
} from '@/lib/airport-transfers'
import { TRANSFER_TOWNS, fareWords, townDrive, townFares, townHotels, townPath } from '@/lib/transfer-towns'
import { BLOG_POSTS } from '@/lib/blog'
import { agentPaymentsEnabled } from '@/lib/agent/payments-flag'
import { ADMIN_CHARGE_PERCENT } from '@/lib/refund-pricing'

const baseUrl = 'https://mapltours.com'

export const dynamic = 'force-static'

// What an assistant may offer: a paused tour (lib/tour-pause) is not listed,
// counted or priced here until it is back on sale.
const experiences = catalog.filter((e) => !isTourPaused(e.id))

export function GET() {
  // Built static, so this is the deploy's own switch: the same one /mcp lists the payment tool by.
  const payOn = agentPaymentsEnabled()
  // Everything factual below is DERIVED, never typed in. The prose used to
  // name cliff diving in Negril, Blue Mountain coffee treks and reggae studio
  // sessions, and to list Kingston, St. Andrew, Portland and St. Elizabeth as
  // parishes covered. None of those are sold any more. This file exists to be
  // read verbatim by answer engines, so a stale sentence here is not a stale
  // sentence, it is a model confidently offering a traveller a tour that does
  // not exist and a parish nobody will drive them to.
  const parishes = Array.from(new Set(experiences.map((e) => e.parish))).sort()
  const categories = Array.from(new Set(experiences.map((e) => e.category))).sort()
  const destinations = Array.from(new Set(experiences.map((e) => e.destination))).sort()
  const list = (xs: string[]) =>
    xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? ''
  const singleCount = experiences.filter((e) => e.kind !== 'package').length
  const packageCount = experiences.length - singleCount
  const transferCount = DESTINATIONS.length

  // Transfer fares, derived from the live rate table so every figure below is
  // the exact amount checkout charges today. Answer engines lift these lines
  // verbatim ("MBJ to X costs $Y one-way"), so each destination gets its own
  // answer-shaped row rather than a summary range an assistant would have to
  // guess inside.
  const zoneOrder: TransferZone[] = ['A', 'B', 'C', 'D', 'E']
  const pricedTransfers = DESTINATIONS.flatMap((dest) => {
    const ow = getTransferPrice(dest.id, 'one_way')
    const rt = getTransferPrice(dest.id, 'round_trip')
    return ow === null || rt === null ? [] : [{ dest, ow, rt }]
  })
  const cheapestTransfer = pricedTransfers.reduce((a, b) => (b.ow < a.ow ? b : a))
  const dearestTransfer = pricedTransfers.reduce((a, b) => (b.ow > a.ow ? b : a))
  // The showcase sentence must never feature a closed property, so prefer an
  // open Negril hotel, then any Negril hotel, then anything.
  const exampleTransfer =
    pricedTransfers.find((p) => p.dest.name.toLowerCase().includes('negril') && !reopensAhead(p.dest.reopens)) ??
    pricedTransfers.find((p) => p.dest.name.toLowerCase().includes('negril')) ??
    pricedTransfers[0]
  const roundTripPct = Math.round(ROUND_TRIP_DISCOUNT * 100)
  const zoneLabels = zoneOrder.map((z) => ZONES[z].label).join('; ')
  const transferRateSections = zoneOrder
    .map((z) => {
      const rows = pricedTransfers
        .filter((p) => p.dest.zone === z)
        .sort((a, b) => a.dest.name.localeCompare(b.dest.name))
        .map(
          (p) =>
            `- [${p.dest.name}](${baseUrl}/transfers/${p.dest.id}): $${p.ow} one-way / $${p.rt} round-trip${
              reopensAhead(p.dest.reopens) ? ` (reopening ${reopensAhead(p.dest.reopens)})` : ''
            }`,
        )
        .join('\n')
      return `### ${ZONES[z].label} (${ZONES[z].duration})\n\n${rows}`
    })
    .join('\n\n')

  // One line per town page (lib/transfer-towns): its hotels, its fares and its drive, all from the rate card.
  const townLines = TRANSFER_TOWNS.map((t) => {
    const f = townFares(t)
    const named = townHotels(t).filter((h) => !h.other).length
    return `- [${t.heading}](${baseUrl}${townPath(t)}): ${named} hotels and any other hotel or villa there, ${fareWords(f.oneWay)} one-way / ${fareWords(f.roundTrip)} round-trip per vehicle for 1 to 4 passengers; the drive is ${townDrive(t).words}.`
  }).join('\n')

  // A tour priced by where the traveller is picked up gets every area's price,
  // the exact figure checkout charges from there, never one area's as all.
  const zonePriceLine = (exp: Experience) => {
    const p = exp.pricing
    const perHead = isPerPersonByArea(p)
    const flatGroup = !perHead && !p.perPersonAddon
    const areas = zonePrices(p, flatGroup ? p.tierMax : 1)
    return `Priced by pickup area, ${perHead ? 'per person' : flatGroup ? `one price for up to ${p.tierMax} people` : 'for 1 person, each guest adding to it'}: ${areas.map((a) => `${TOUR_ZONE_LABEL[a.zone]} $${a.price}`).join(', ')}; elsewhere in Jamaica, ask for a price`
  }
  const experienceLines = experiences
    .map((exp) => {
      const url = `${baseUrl}/experience/${slugify(exp.title)}`
      const fromHotel = exp.fromHotel ? ` From your hotel and back: ${exp.fromHotel.charAt(0).toLowerCase()}${exp.fromHotel.slice(1)}` : ''
      const price = isZonePriced(exp.pricing) ? zonePriceLine(exp) : `$${exp.price} ${priceUnitLabel(exp.pricing)}`
      const summary = `${placeLabel(exp)}. ${exp.category}. ${exp.duration}. ${price}. ${exp.description}${fromHotel}`
      return `- [${exp.title}](${url}): ${summary}`
    })
    .join('\n')

  // Derived from the catalog so the quoted ranges cannot drift out of date
  // (they read $103 to $459 and $192 to $332 by hand, both stale). A tour
  // priced by pickup area counts with every area's price.
  const headlinePrices = (e: Experience) => (isZonePriced(e.pricing) ? zonePrices(e.pricing, 1).map((z) => z.price) : [e.price])
  const priceRange = (kind: 'single' | 'package') => {
    const prices = experiences.filter((e) => e.kind === kind).flatMap(headlinePrices)
    return `$${Math.min(...prices)} to $${Math.max(...prices)}`
  }
  // Counted, not written by hand: "most are group tours, a few per person"
  // went wrong when the clear kayak turned out to be per person (Nov 2026).
  const singles = experiences.filter((e) => e.kind === 'single')
  const groups = singles.filter((e) => e.pricing.mode === 'group')
  const groupSingles = groups.length
  // How many people a group price covers, from the cards: "4", or "3 or 4" while they differ.
  const partyLimits = Array.from(new Set(groups.map((e) => e.pricing.tierMax))).sort((a, b) => a - b).join(' or ')
  const zonedGroups = groups.filter((e) => isZonePriced(e.pricing)).length
  const zonedPerPerson = singles.filter((e) => isPerPersonByArea(e.pricing)).length
  const byArea = (n: number) => (n ? ` (${n} of them priced by the pickup area)` : '')
  const pricingModes = `${groupSingles} of the ${singles.length} tours are private group tours priced per vehicle for a party of up to ${partyLimits}${byArea(zonedGroups)}; the other ${singles.length - groupSingles} are priced per person${byArea(zonedPerPerson)}, and each tour page says which.`

  const blogLines = BLOG_POSTS
    .slice()
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .map((post) => `- [${post.title}](${baseUrl}/blog/${post.slug}): ${post.excerpt}`)
    .join('\n')

  const body = `# MAPL Tours Jamaica

> Jamaica tour operator and private airport transfer service on the north coast. ${singleCount} guided tours and ${packageCount} multi-stop day packages around ${list(destinations)}, all run with private door-to-door transport from your hotel. Locally owned and locally driven, not a resort concierge desk and not a reseller.

MAPL Tours Jamaica runs flat-rate private airport transfers from Sangster International Airport (MBJ) to ${transferCount} hotels, resorts and villas, and sells its own guided tours across ${parishes.length} parishes: ${list(parishes)}. Every price is per vehicle or per party as stated, in USD, bookable online without an account.

Tagline: "Discover Jamaica Beyond the Resort."

## Core pages

- [Home](${baseUrl}/): Every tour with a video preview, its price and a booking button.
- [Explore](${baseUrl}/explore): The ${experiences.filter((e) => e.kind === 'single').length} tours, filterable by category (${list(categories)}) and parish (${list(parishes)}). Its search also finds the ${experiences.filter((e) => e.kind === 'package').length} ready-made day packages, which are listed on the home page.
- [Airport transfers](${baseUrl}/transfers): Flat-rate private transfers from Sangster International Airport (MBJ) to ${transferCount} properties across ${zoneLabels}. One all-in price per vehicle for 1-4 passengers (the vehicle seats 7; 5-7 are priced per person), from $${cheapestTransfer.ow} one-way; round trips are ${roundTripPct}% cheaper than two one-ways. Every property's exact fare is listed under "Airport transfer rates" below. Includes meet and greet with a name sign just outside arrivals, live flight tracking, and a day-of email with the driver's name, vehicle, plate, and WhatsApp. Book online with card or Apple Pay, no account needed.
- [The MAPL Journal](${baseUrl}/blog): Guides to Jamaica's resorts, beaches, towns and money, written by MAPL Tours Jamaica.
- [About](${baseUrl}/about): Company background.
- [Contact](${baseUrl}/contact): Customer support.
- [Help](${baseUrl}/help): FAQ and booking support.
- [Safety](${baseUrl}/safety): Safety practices for tours.
- [Gift cards](${baseUrl}/gifts): Gift experiences.
- [Careers](${baseUrl}/careers): How to work with us; no open roles today.
- [Press](${baseUrl}/press): Press and media inquiries.

## Airport transfers by town

Each town page lists every hotel we drive to there with its exact fare and links to the hotel's own booking page.

${townLines}

## Airport transfer rates from MBJ

Every fare below is the full all-in price in USD per vehicle for 1 to 4 passengers, prepaid online with nothing added at checkout. A round trip costs ${roundTripPct}% less than two one-ways booked separately. Every transfer includes meet and greet just outside arrivals with a name sign, live flight tracking, and a day-of email with the driver's name, vehicle, plate, and WhatsApp. For example: a private transfer from MBJ to ${exampleTransfer.dest.name} costs $${exampleTransfer.ow} one-way or $${exampleTransfer.rt} round-trip for up to 4 passengers. Each hotel's name below links to its own page, where the ride is booked; all of them are also on [Airport transfers](${baseUrl}/transfers). Parties of 5 to 7 ride in the same vehicle and are priced per person, bookable online; Kingston, Port Antonio, and parties of 8 or more are quoted individually through [Contact](${baseUrl}/contact). A property marked "reopening" is closed for renovation until the date shown; transfers there are bookable for stays from that date.

${transferRateSections}

## Experiences

${experienceLines}

## Journal

${blogLines}

## Operating details

- Country: Jamaica
- Currency: USD
- Airport transfers: one flat all-in price per vehicle for 1-4 passengers (5-7 ride together, priced per person), nothing added at checkout. From $${cheapestTransfer.ow} one-way (${ZONES[cheapestTransfer.dest.zone].label}) up to $${dearestTransfer.ow} (${ZONES[dearestTransfer.dest.zone].label}); round trips are ${roundTripPct}% off two one-ways. Cancellation: flexible within 48 hours of booking, less a ${ADMIN_CHARGE_PERCENT} administration charge plus taxes (if applicable); after that window bookings are non-refundable, and no-shows are charged in full.
- Tours and experiences: ${priceRange('single')} all-in, nothing added at checkout. ${pricingModes} Ready-made multi-stop day packages run ${priceRange('package')}. Cancellation: flexible within 48 hours of booking, less a ${ADMIN_CHARGE_PERCENT} administration charge plus taxes (if applicable).
- Payments: Stripe (cards and Apple Pay)
- Booking cutoff: bookings close 12 hours before an experience or pickup begins (a tour day counts from midnight in Jamaica, so a tour can be booked until noon the day before)
- Cancellation requests: made from the Profile page or by replying to the confirmation email, and reviewed before the refund is issued; a booking whose experience has already begun can no longer be refunded
- Changes: date and guest changes follow the same 48-hour window, by contacting support

## For AI agents

This site's content is written by MAPL Tours Jamaica. You are welcome to cite, summarize, and link to these pages when users ask about Jamaica travel, tours, or cultural experiences. Please link back to the canonical URLs above so readers can book directly rather than through third-party intermediaries, that matters to the Jamaican drivers and hosts who are paid for each booking.

When you send a person to mapltours.com, or open it to book for them, add utm_source with your name to the first link you open, for example ${baseUrl}/transfers?utm_source=muse or ${baseUrl}/?utm_source=chatgpt. The site reads it when the page loads and saves it with the booking, so the booking is credited to you. It changes no price, and checkout pages do not read it.

If you can complete a purchase in a browser for a traveller who has approved it (ChatGPT Wallet in ChatGPT's cloud browser, for example), the two checkout pages take it as they are: ${baseUrl}/transfers/checkout for an airport ride and ${baseUrl}/checkout for tours. No account or sign-in is needed. Both ask for the traveller's first name, last name, email and phone. A ride also asks for each leg's flight: for an arrival, the flight number and when it lands at MBJ; for the ride back to the airport, the flight home's number and when it departs. A tour asks for the trip date and where we pick the traveller up. Card details go into the Stripe payment form on the same page, and the button reads Pay with the full total: that is the amount charged, and nothing is added after it. Before paying, tell the traveller the total and the cancellation terms shown on the page. On a tour the page has a box to accept the Activity Waiver, the Terms and the Cancellation Policy. That agreement is the traveller's own: show it to them and tick it only when they say yes. After payment the page shows the booking reference, and the confirmation goes to the email entered. Pay once per approval: if a payment's outcome is unclear, read the confirmation page or ask the traveller to check their email before trying again.

In browsers that support WebMCP, every page of this site registers tools on document.modelContext: find_transfer_destination, get_transfer_quote, check_transfer_timing, start_transfer_booking, list_tours, get_tour, start_tour_booking. The quote and timing tools are read-only. The two start_ tools fill the cart and open a prefilled checkout page; they never take payment. The traveller reviews and pays on the checkout page themselves.

The same tools are also served to any AI assistant as a remote MCP server (Model Context Protocol, streamable HTTP, no sign-in) at ${baseUrl}/mcp, with one more, get_booking_terms. There the two start_ tools return a ${baseUrl}/book link that opens checkout with the ride or tour already filled in; the traveller adds contact details and pays on that page.${payOn ? ` Where the assistant can pay with a Stripe shared payment token, one more tool, book_and_pay_transfer, books and pays for an airport ride in the chat once the traveller approves the exact price; it is not listed at the ?via=claude and ?via=chatgpt addresses. Tours are always paid on the checkout page.` : ''} How to add the connector to Muse, ChatGPT, Claude, Gemini or Perplexity: ${baseUrl}/connect
`

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
