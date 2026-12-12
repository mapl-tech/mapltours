'use client'

import { useCallback, useMemo, useState, useId, isValidElement, cloneElement, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { HotelDetails, HotelTop, type HotelIntro } from './HotelIntro'
import { getImageProps } from 'next/image'
import AreaCarousel from './AreaCarousel'
import {
  Plane,
  MapPin,
  Clock,
  ShieldCheck,
  Mail,
  Check,
  ArrowUpDown,
  ArrowLeftRight,
} from 'lucide-react'
import {
  buildQuote,
  type TransferTripType,
  zoneFromPrice,
  getTransferPrice,
  areaFromPrice,
  getDestination,
  MAX_TRANSFER_PASSENGERS,
} from '@/lib/airport-transfers'
import { useTransfersCart } from '@/lib/transfers-cart'
import { trackViewItem, trackLead } from '@/lib/analytics'
import { useI18n } from '@/lib/i18n'
import { HERO } from '@/lib/images'
import PlacePicker, { AIRPORT_ID, type PlaceOffer } from './PlacePicker'
import PlaceFinder from './PlaceFinder'
import { pricedAsLine, type PlaceOnRide } from '@/lib/unlisted-place'
import FareTables from './FareTables'
import HotelDirectory from './HotelDirectory'
import type { TownLink } from '@/lib/transfer-towns'
import Arrow, { RouteText } from '@/components/ui/Arrow'
import DriverReviews, { DriverQuoteLine } from './DriverReviews'
import {
  TRANSFER_FAQS as FAQS,
} from '@/lib/airport-transfers-content'

/* High-intent shortcut routes, these are the searches that convert. Click
   one and the quote calculator preselects, then we scroll the user there
   so they can hit "Book" in two taps. Prices are read from the live ZONES
   table so they stay in sync with rate changes. */
const POPULAR_ROUTES: Array<{
  destinationId: string
  label: string
  travelTime: string
  /** SEO + screen-reader copy for the long-tail keyword */
  searchPhrase: string
}> = [
  { destinationId: 'sandals-negril', label: 'MBJ → Negril', travelTime: '1h 30m', searchPhrase: 'Montego Bay airport to Negril private transfer' },
  { destinationId: 'sandals-ochi', label: 'MBJ → Ocho Rios', travelTime: '1h 45m', searchPhrase: 'MBJ to Ocho Rios airport transfer' },
  { destinationId: 'iberostar-rose-hall', label: 'MBJ → Rose Hall', travelTime: '20m', searchPhrase: 'Montego Bay airport to Rose Hall hotel transfer' },
  { destinationId: 'royalton-blue-water-trelawny', label: 'MBJ → Falmouth', travelTime: '40m', searchPhrase: 'MBJ to Falmouth resort transfer' },
]

/* Our flat fare beside a taxi on three much-booked rides (round trip). The
   taxi ranges are indicative, as the note under the table says. */
const COMPARE_ROUTES: Array<{ destinationId: string; area: string; hotel: string; taxi: [number, number] }> = [
  { destinationId: 'riu-negril', area: 'Negril', hotel: 'Riu Negril', taxi: [240, 400] },
  { destinationId: 'moon-palace-ocho-rios', area: 'Ocho Rios', hotel: 'Moon Palace Jamaica', taxi: [240, 400] },
  { destinationId: 'iberostar-rose-hall', area: 'Rose Hall', hotel: 'Iberostar Waves', taxi: [90, 160] },
]

/* Hero + per-zone imagery, all confirmed-Jamaica Pexels photos already
   used elsewhere on the site. Alt text is descriptive for SEO + a11y. */
const HERO_IMAGE = {
  src: HERO, // aerial Buff Bay coastal road
  alt: 'Aerial view of Jamaica’s north-coast road between Montego Bay and Ocho Rios, the route MAPL Tours Jamaica drivers use for airport transfers.',
}

// Shown from 901px only (see the hero below), so it is sized for that column.
const heroImageProps = getImageProps({
  src: HERO_IMAGE.src,
  alt: HERO_IMAGE.alt,
  fill: true,
  sizes: '520px',
  style: { objectFit: 'cover' },
}).props
// A 1x1 transparent GIF: the source a hidden picture picks, so it fetches nothing.
const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

// Mercy's branch passed an hourly illustrative activity feed here. This
// surface renders the real aggregates from /api/transfers/activity instead
// (LiveActivityLine); fabricated counts were purged by owner instruction.

/**
 * `initialDestinationId` seeds the route picker from the SERVER, for the
 * per-resort landing pages at /transfers/<Resort>. The ?to= deep link below
 * still works and still wins for anything that uses it; this is the same
 * preselection for a URL that carries the resort in its PATH instead of its
 * query string, so a Google Ads final URL can be a real page rather than a
 * redirect. Both guard on getDestination, so an unknown id simply does nothing.
 */
export default function TransfersView({ initialDestinationId, hotelDirectory = false, towns, hotel }: {
  initialDestinationId?: string
  /** /transfers lists every hotel page under the rate card; the hotel pages themselves do not. */
  hotelDirectory?: boolean
  /** The town pages, listed above the hotels in that directory (worked out on the server: lib/transfer-towns). */
  towns?: TownLink[]
  /** Set on a hotel page: its own top replaces the generic hero, and its details follow the quote card. */
  hotel?: HotelIntro
} = {}) {
  const router = useRouter()
  const addQuote = useTransfersCart((s) => s.addQuote)
  // Two formatters on purpose. formatPrice converts by a hardcoded rate and
  // swaps the symbol, which is right for the indicative "from" prices a
  // visitor browses. formatUsd is the amount Stripe will actually take: the
  // PaymentIntent is created with currency 'usd' whatever the site language,
  // so a quote or a Book button reading "EUR182" promised a currency and a
  // rate MAPL does not charge in.
  const { formatPrice, formatUsd } = useI18n()

  const [destinationId, setDestinationId] = useState<string>(
    initialDestinationId && getDestination(initialDestinationId) ? initialDestinationId : ''
  )

  // "My hotel isn't listed". Opens "Find where you're staying" (PlaceFinder):
  // the guest's own place, found on Google, priced as the nearest hotel we
  // price within 3 km (lib/unlisted-place). The fare is that hotel's, so the
  // quote below is an ordinary one for it; `place` only says where the driver
  // goes. Too far, off the island, or Google down: the hand-priced request
  // (`askByHand`), which never produces a quote.
  const [notListed, setNotListed] = useState(false)
  const [askByHand, setAskByHand] = useState(false)
  const [place, setPlace] = useState<PlaceOnRide | null>(null)
  const [askForm, setAskForm] = useState({ hotel: '', email: '' })
  // The last thing typed into a hotel box. When the picker finds nothing and
  // the visitor asks for a price, the form opens with it already filled in.
  const [hotelQuery, setHotelQuery] = useState('')
  const [askState, setAskState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [askError, setAskError] = useState<string | null>(null)
  // Honeypot, matching /api/contact's contract. Real people never fill it.
  const [askWebsite, setAskWebsite] = useState('')

  // Deep links (blog resort reviews, ads) preselect the route via ?to=<id>.
  // Read client-side from location so the page stays fully static; runs once
  // after hydration and never overrides a choice the visitor already made.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const to = params.get('to')
    if (to && getDestination(to)) {
      setDestinationId((cur) => cur || to)
    }
    // ?find=1: the checkout's "Change place" and "Find it again" land here
    // with the place search open.
    if (params.get('find') === '1') setNotListed(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  /**
   * Which end of the journey the guest starts at.
   *
   * Every fare we sell has Sangster at one end, so this is a direction rather
   * than a second destination. It used to be INFERRED server-side from whether
   * arrival details were filled in, which meant a guest booking a hotel to
   * airport run had no way to say so and hoped the inference agreed with them.
   * A round-trip always begins at the airport, so the choice only applies to a
   * one-way.
   */
  const [fromAirport, setFromAirport] = useState(true)

  // The two boxes are one direction plus one hotel, never two free places.
  // Sangster is always at exactly one end, so the box that does not hold it
  // is offered hotels only, and the box that holds it offers nothing else.
  const pickupValue = fromAirport ? AIRPORT_ID : destinationId
  const dropoffValue = fromAirport ? destinationId : AIRPORT_ID
  const pickupOffer: PlaceOffer = fromAirport ? 'airport' : 'hotels'
  const dropoffOffer: PlaceOffer = fromAirport ? 'hotels' : 'airport'

  // A round trip is arrival plus departure, so it always begins at the
  // airport; flipping the direction is a one-way idea only.
  const chooseTripType = (t: TransferTripType) => {
    setTripType(t)
    if (t === 'round_trip') setFromAirport(true)
  }
  const swapDirection = () => {
    if (tripType === 'one_way') setFromAirport((v) => !v)
  }
  // Clearing the airport out of a box means "I start (or finish) somewhere
  // else": the airport moves to the other box on its own and this one waits
  // for a hotel. Clearing a hotel just empties it; the airport stays put.
  // Choosing or clearing a hotel replaces a place found on the map: the guest
  // is going there instead. Moving the airport between the boxes keeps it.
  const onPickupChange = (v: string) => {
    if (v === AIRPORT_ID) { setFromAirport(true); return }
    setPlace(null)
    if (v === '') {
      if (fromAirport) setFromAirport(false)
      setDestinationId('')
      return
    }
    revealFare()
    if (tripType === 'round_trip') { setDestinationId(v); return }
    setFromAirport(false)
    setDestinationId(v)
  }
  const onDropoffChange = (v: string) => {
    if (v === AIRPORT_ID) { setFromAirport(false); return }
    setPlace(null)
    if (v === '') {
      if (!fromAirport) setFromAirport(true)
      setDestinationId('')
      return
    }
    revealFare()
    setFromAirport(true)
    setDestinationId(v)
  }
  // A place found on the map rides as the hotel it is priced as.
  const onPlacePriced = (p: PlaceOnRide) => {
    setPlace(p)
    setDestinationId(p.hotelId)
    setNotListed(false)
    setAskByHand(false)
    revealFare()
  }
  // What the boxes, the fare line and the shortcut bar call the hotel end.
  const endName = place ? place.name || place.label : ''

  /**
   * Show the fare a hotel pick just produced. On a phone the pick left focus
   * in the hotel box, so the keyboard stayed up, the page hid its sticky Book
   * bar (it hides while a card field has focus) and the price and the Book
   * button sat below the fold: measured at 390x844, the price at y=939 and
   * Book at y=1041 after choosing Sandals Negril. So on a touch screen the box
   * lets go of focus at once (closing the keyboard), focus moves on to Book
   * once the fare has enabled it (so a keyboard or switch user on a tablet
   * carries on from there, not from the top of the page), and only if Book
   * is off screen or under the sticky strip is it brought to the middle. A
   * desktop is left alone: no keyboard covers the page and no sticky strip
   * sits over the button, so moving it would only scroll the hotel box the
   * guest just used out of view (measured at 1440x900).
   */
  const bookRef = useRef<HTMLButtonElement>(null)
  const revealFare = () => {
    if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return
    const active = document.activeElement
    if (active instanceof HTMLInputElement && active.getAttribute('role') === 'combobox') active.blur()
    // After the list closes, the fare paints and (on a phone) the keyboard
    // has gone, or the measurement below is taken against the wrong screen.
    window.setTimeout(() => {
      const btn = bookRef.current
      if (!btn) return
      if (!btn.disabled && (document.activeElement === document.body || document.activeElement == null)) btn.focus({ preventScroll: true })
      const r = btn.getBoundingClientRect()
      const vv = window.visualViewport
      const bottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 104
      const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 56
      if (r.top >= top && r.bottom <= bottom) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      btn.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    }, 350)
  }
  const [tripType, setTripType] = useState<TransferTripType>('round_trip')
  // Starts at 1, matching the tour cart. Transfer fares are per VEHICLE for
  // Parties of 5+ price per person, so passengers now feeds the quote.
  const [passengers, setPassengers] = useState<number>(1)
  // bio.mapltours.com prices a ride with a trip type and a party size and
  // hands both over as ?trip=round-trip|one-way&pax=N next to ?to=. Read once
  // after hydration, like `to`, so the guest lands on the ride they priced.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const trip = p.get('trip')
    if (trip === 'one-way' || trip === 'one_way') setTripType('one_way')
    else if (trip === 'round-trip' || trip === 'round_trip') setTripType('round_trip')
    const pax = Number(p.get('pax'))
    if (Number.isInteger(pax) && pax >= 1 && pax <= 7) setPassengers(pax)
  }, [])

  const quote = useMemo(
    () => (destinationId ? buildQuote(destinationId, tripType, passengers) : null),
    [destinationId, tripType, passengers],
  )

  // The phone's sticky "Booking shortcut" bar must never sit over a field
  // being filled. On a 390px screen it covered the top of the Drop-off box on
  // the first screen, and while the hotel list was open it floated over the
  // list. So it hides while a field in the fare card has focus, and while the
  // card is on screen with no fare yet, when its only job ("Book now", a
  // scroll to this card) is already done. With a fare it stays, as the Book
  // shortcut for a guest who has scrolled on. Starts hidden: on a phone the
  // card is on the first screen, and a bar that flashed in and out would
  // shift the eye for nothing.
  const quoteCardRef = useRef<HTMLDivElement>(null)
  const [cardInView, setCardInView] = useState(true)
  const [cardFieldFocus, setCardFieldFocus] = useState(false)
  useEffect(() => {
    const card = quoteCardRef.current
    if (!card) return
    const isField = (el: EventTarget | null) => el instanceof Element && el.matches('input, select, textarea')
    const onIn = (e: FocusEvent) => { if (isField(e.target)) setCardFieldFocus(true) }
    const onOut = (e: FocusEvent) => {
      if (!(isField(e.relatedTarget) && card.contains(e.relatedTarget as Node))) setCardFieldFocus(false)
    }
    card.addEventListener('focusin', onIn)
    card.addEventListener('focusout', onOut)
    // In view means above the strip the bar itself occupies.
    const io = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([entry]) => setCardInView(entry.isIntersecting), { rootMargin: '0px 0px -96px 0px' })
    io?.observe(card)
    return () => {
      card.removeEventListener('focusin', onIn)
      card.removeEventListener('focusout', onOut)
      io?.disconnect()
    }
  }, [])
  const stickyHidden = cardFieldFocus || (!quote && cardInView)

  // A fare seen for a chosen hotel is the transfer equivalent of viewing a
  // product. Once per hotel, not per toggle of trip type or passengers.
  useEffect(() => {
    if (!destinationId) return
    const q = buildQuote(destinationId, 'round_trip', 1)
    if (!q) return
    trackViewItem({
      value: q.priceUsd,
      currency: 'USD',
      items: [{ id: q.destinationId, name: `Airport transfer, ${q.destinationName}`, category: 'transfer round trip', price: q.priceUsd, quantity: 1 }],
    })
  }, [destinationId])

  const handleBook = () => {
    if (!quote) return
    // One transfer per cart: this REPLACES anything already there. Warn first
    // if it is a different ride, so a guest who came back to add a second leg
    // is not silently swapped out of the one they already had.
    const existing = useTransfersCart.getState().items[0]
    // Direction is part of the ride's identity. A guest who booked
    // airport-to-hotel and comes back, taps Swap and books the ride home is
    // building the SAME destination and trip type in the other direction;
    // comparing without direction treated that as the same ride and silently
    // replaced their outbound with the return, and they only found out when
    // one leg of their holiday had no car. The message says which ride is
    // being given up, and that the two legs cannot share a cart.
    const nextFromAirport = tripType === 'round_trip' ? true : fromAirport
    // Legacy carts predate the direction field. The server decides their
    // direction from arrivalAt ALONE: a legacy one-way with an arrival leg is
    // the ride from the airport, and one without is the ride home, whether or
    // not departureAt happens to be filled in. Mirror that exactly; an extra
    // departureAt condition here made the client call a timestamp-less
    // one-way outbound while the server called it homebound, and the swap
    // warning fired (or stayed silent) against the wrong ride.
    const existingFromAirport =
      existing == null
        ? true
        : existing.fromAirport ?? !(existing.tripType === 'one_way' && !existing.arrivalAt)
    // A place found on the map is part of the ride's identity: two villas
    // priced as one hotel are two different rides.
    const samePlace = (existing?.place?.id ?? null) === (place?.id ?? null)
    const existingName = existing ? (existing.place ? existing.place.name || existing.place.label : existing.destinationName) : ''
    const replacing =
      existing &&
      (existing.destinationId !== quote.destinationId ||
        !samePlace ||
        existing.tripType !== quote.tripType ||
        existingFromAirport !== nextFromAirport)
    if (replacing) {
      const oppositeLeg =
        existing.destinationId === quote.destinationId &&
        samePlace &&
        existing.tripType === quote.tripType &&
        existingFromAirport !== nextFromAirport
      const ok = window.confirm(
        oppositeLeg
          ? `Your cart holds the ${existingFromAirport ? 'airport-to-hotel' : 'hotel-to-airport'} ride to ${existingName}. ` +
            `We book one transfer at a time, so this replaces it with the ${nextFromAirport ? 'airport-to-hotel' : 'hotel-to-airport'} ride. ` +
            `Book the other leg separately afterwards, or choose a round trip to cover both. Continue?`
          : `Your cart already holds a transfer to ${existingName}. ` +
            `We book one transfer at a time, so this will replace it. Continue?`,
      )
      if (!ok) return
    }
    addQuote(quote, { fromAirport: nextFromAirport, ...(place ? { place } : {}) })
    // The cart refuses a place that is not priced as this hotel rather than
    // booking the hotel itself; never go on to pay for what it did not take.
    const added = useTransfersCart.getState().items[0]
    if (!added || added.destinationId !== quote.destinationId || (added.place?.id ?? null) !== (place?.id ?? null)) return
    router.push('/transfers/checkout')
  }

  // `focusHotel` puts the cursor in the hotel field as well, so the "Book now"
  // buttons land the visitor ready to type instead of on an empty card. The
  // focus happens inside the tap (iOS only opens the keyboard for a focus that
  // is part of a user gesture) with preventScroll, and the smooth scroll to
  // the card follows.
  const scrollToQuote = (focusHotel = false) => {
    const card = document.getElementById('quote')
    if (focusHotel && card) {
      const boxes = Array.from(card.querySelectorAll<HTMLInputElement>('input[role="combobox"]'))
      const hotel = boxes.find((b) => !b.value) ?? boxes.find((b) => !/sangster/i.test(b.value))
      hotel?.focus({ preventScroll: true })
    }
    card?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // An area card: back to the booking box with the hotel list open on that
  // area, once the page has stopped moving (opening it mid-scroll fought the
  // picker's own scroll into view).
  const [browse, setBrowse] = useState<string | null>(null)
  const clearBrowse = useCallback(() => setBrowse(null), [])
  const browseArea = (query: string) => {
    const card = document.getElementById('quote')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let done = false
    const open = () => {
      if (done) return
      done = true
      window.removeEventListener('scrollend', open)
      setBrowse(query)
    }
    window.addEventListener('scrollend', open)
    window.setTimeout(open, reduce ? 50 : 900)
    card?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  // Prefill the calculator from a popular-route tile, then scroll the user
  // to the booking card. Two taps from cold land to checkout: tile, then
  // "Book for $X →".
  /* Put the enquiry form back to a blank slate.
     Without this the panel is one-shot: askForm/askState live here rather than
     in the panel, so unmounting the panel preserves them and re-opening the
     unlisted branch renders a success message about a hotel the visitor is no
     longer asking about, with no form to submit a second one. */
  const resetAsk = () => {
    setAskForm({ hotel: '', email: '' })
    setAskState('idle')
    setAskError(null)
  }
  /** Open the "tell us your hotel" form with whatever the visitor typed. */
  const openNotListed = (typed?: string) => {
    setNotListed(true)
    setAskByHand(false)
    setAskState('idle')
    setAskError(null)
    setAskForm({ hotel: (typed ?? hotelQuery).trim(), email: '' })
  }

  /* Ask us to price an unlisted property.
     Reuses /api/contact exactly as the partner form does: it already carries
     the honeypot, the rate limit, the ops alert and the visitor auto-reply.
     Nothing here creates a booking, a quote or a PaymentIntent. */
  const submitHotelRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (askState === 'sending') return
    setAskError(null)
    setAskState('sending')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: askForm.email.split('@')[0] || 'Transfer enquiry',
          email: askForm.email,
          subject: `Unlisted hotel · ${askForm.hotel}`,
          message:
            `A visitor could not find their hotel in the transfers picker.\n\n` +
            `Hotel or address: ${askForm.hotel}\n` +
            `Trip type: ${tripType === 'round_trip' ? 'Round-trip' : 'One-way'}\n` +
            `Passengers: ${passengers}\n\n` +
            `Reply with a flat quote, and add the property to DESTINATIONS if we serve it.`,
          website: askWebsite,
          // Lets the server send the guest the price-request reply, not the
          // general one that echoes the internal note above.
          kind: 'price_request',
          hotel: askForm.hotel,
          tripType,
          passengers,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAskError(
          data.error ||
            'We could not send that. Please email contact@mapltours.com and we will price it.',
        )
        setAskState('idle')
        return
      }
      setAskState('sent')
      trackLead('unlisted_hotel')
    } catch {
      setAskError('Network error. Please check your connection and try again.')
      setAskState('idle')
    }
  }

  const selectRoute = (destId: string, trip: TransferTripType = 'round_trip') => {
    setDestinationId(destId)
    // A pick from the rate card far below scrolls 10,000px up; focus must
    // travel with it or the next Tab starts back at the fare button.
    window.setTimeout(() => document.getElementById('quote')?.focus({ preventScroll: true }), 700)
    // A popular-route tile is a real destination, so leave the unlisted-hotel
    // branch behind or the picker would show one thing and price another.
    setNotListed(false)
    resetAsk()
    setTripType(trip)
    setFromAirport(true)
    // Reset to the site default alongside the trip type. This read
    // `setPassengers((p) => p)`, a no-op that looked like a reset and left the
    // previous tile's passenger count attached to the newly picked route.
    setPassengers(1)
    setTimeout(() => scrollToQuote(), 60)
  }

  const trustItems = (
    <>
              <TrustItem
                icon={<Plane size={17} />}
                title="Flight tracked"
                body="Your driver adjusts to real-time arrivals."
              />
              <TrustItem
                icon={<MapPin size={17} />}
                title="Meet-and-greet"
                body="MAPL Tours Jamaica sign at arrivals, bags handled."
              />
              <TrustItem
                icon={<ShieldCheck size={17} />}
                title="Your driver, by name"
                body="Name, vehicle, plate and WhatsApp before pickup."
              />
              <TrustItem
                icon={<Mail size={17} />}
                title="A person on email"
                body="Replies within 24 hours, and your driver on WhatsApp on the day."
              />
    </>
  )

  const routesSection = (
      <section className="xfer-routes-section" aria-label="Popular airport-transfer routes">
        <div className="container" style={{ maxWidth: 1100 }}>
          <div className="xfer-routes-head">
            <Kicker>Most-booked routes</Kicker>
            <h2 className="xfer-routes-h2">Tap a route to book in two taps.</h2>
          </div>
          <div className="xfer-routes-grid">
            {POPULAR_ROUTES.map((r) => {
              const q = buildQuote(r.destinationId, 'round_trip', 1)
              if (!q) return null
              return (
                <button
                  key={r.destinationId}
                  type="button"
                  className="xfer-route-tile"
                  onClick={() => selectRoute(r.destinationId)}
                  aria-label={`${r.searchPhrase}, round-trip from ${formatPrice(q.priceUsd)}`}
                >
                  <div className="xfer-route-tile-top">
                    <span className="xfer-route-tile-label"><RouteText text={r.label} /></span>
                    <span className="xfer-route-tile-time">{r.travelTime}</span>
                  </div>
                  <div className="xfer-route-tile-bottom">
                    <span className="xfer-route-tile-from">From</span>
                    <span className="xfer-route-tile-price">{formatPrice(q.priceUsd)}</span>
                    <span className="xfer-route-tile-rt">round-trip</span>
                  </div>
                  <span className="xfer-route-tile-cta">Book<Arrow /></span>
                </button>
              )
            })}
          </div>
        </div>
      </section>
  )

  return (
    <div
      className="xfer-page"
      style={{
        minHeight: '100vh',
        paddingTop: 'var(--nav-h)',
        background: 'var(--bg-warm)',
        color: 'var(--text-primary)',
      }}
    >
      {/* ───────────── HERO (a hotel page has its own top) ───────────── */}
      {hotel ? <HotelTop hotel={hotel} /> : (
      <section className="xfer-hero">
        <div className="container xfer-hero-grid" style={{ maxWidth: 1180 }}>
          {/* Copy */}
          <div className="xfer-hero-copy">
            <h1 className="xfer-hero-h1">
              Sangster to your hotel.{' '}
              <span style={{ fontStyle: 'italic', fontWeight: 500 }}>
                Avoid the hassle.
              </span>
            </h1>
            <p className="xfer-hero-sub">
              Private vehicle for up to 7 passengers, priced up front. Meet-and-greet
              at arrivals, flight tracking, and a driver who knows the road and
              is named in your email before pickup.
            </p>

            {/* Each figure is the CHEAPEST rate to that area, derived from the
                rate table rather than pinned to one hotel, so a rate change
                can never leave the hero advertising a price we don't offer.
                "From" governs all three. */}
            <p className="xfer-hero-price-strip">
              <span>From <strong>{formatPrice(areaFromPrice('Rose Hall', 'one_way'))}</strong> to Rose Hall</span>
              <span aria-hidden>·</span>
              <span><strong>{formatPrice(areaFromPrice('Negril', 'one_way'))}</strong> to Negril</span>
              <span aria-hidden>·</span>
              <span><strong>{formatPrice(areaFromPrice('Ocho Rios', 'one_way'))}</strong> to Ocho Rios</span>
              <span aria-hidden>·</span>
              <span style={{ color: 'var(--text-tertiary)' }}>flat per vehicle, one-way</span>
            </p>

            <div className="xfer-hero-cta-row">
              <button
                type="button"
                className="btn-primary"
                onClick={() => scrollToQuote(true)}
                style={{ height: 50, padding: '0 26px', fontSize: 14 }}
              >
                Book now<Arrow />
              </button>
              <div className="xfer-hero-rating">
                <span className="xfer-hero-rating-text">
                  One fare covers 1 to 4. Seats up to 7, priced per person from 5
                </span>
              </div>
            </div>

            {/* Trust strip (desktop position; phones show it under the quote card) */}
            <div className="xfer-trust-strip xfer-trust-strip--hero">
              {trustItems}
            </div>
          </div>

          {/* Image. Phones and tablets hide it (.xfer-hero-image is display
              none to 900px: the quote card comes first there), so they get
              an empty source and download nothing. As a `priority` Image it
              was preloaded everywhere: every phone fetched it first, 58 KB
              at high priority for a photo it never showed (Oct 6 2026). */}
          <div className="xfer-hero-image">
            <picture>
              <source media="(max-width: 900px)" srcSet={EMPTY_IMAGE} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...heroImageProps} alt={HERO_IMAGE.alt} loading="eager" fetchPriority="high" />
            </picture>
            <div className="xfer-hero-image-scrim" aria-hidden />
            <div className="xfer-hero-image-caption">
              <span className="xfer-hero-image-caption-kicker">En route</span>
              <p>North coast between MBJ and Ocho Rios</p>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ───────────── POPULAR ROUTES (high-intent capture; under the card on a hotel page) ───────────── */}
      {hotel ? null : routesSection}

      {/* ───────────── QUOTE CARD ───────────── */}
      <section id="quote" className="xfer-quote-section" tabIndex={-1} style={{ outline: 'none' }}>
        <div className="container" style={{ maxWidth: 820 }}>
          {/* data-booking-form: the 5% popup waits while this is being filled
              (components/CouponPopup.tsx). */}
          <div className="xfer-quote-card" ref={quoteCardRef} data-booking-form="">
            {/* Gold hairline, prestige cue matching the email templates */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background:
                  'linear-gradient(90deg, transparent, var(--gold) 50%, transparent)',
                opacity: 0.7,
              }}
            />

            <div style={{ marginBottom: 24 }}>
              <h2 className="xfer-quote-h2">
                Your ride,{' '}
                <span style={{ fontStyle: 'italic', fontWeight: 500 }}>
                  priced up front.
                </span>
              </h2>
              <LiveActivityLine />
            </div>

            {/* Two ends, stated plainly. One is always Sangster, so the box
                that does not hold the airport lists hotels only, and the box
                that holds it lists nothing else: an impossible pair (two
                hotels, two airports) cannot be built, and nobody has to work
                out which box the airport belongs in. Side by side on a wide
                screen with a swap between them; stacked on a phone. */}
            <div className="xfer-route">
              <div className="xfer-route-field">
                <Field label="Pickup">
                  <PlacePicker
                    label="Pickup location"
                    value={pickupValue}
                    valueLabel={!fromAirport && place ? endName : undefined}
                    offer={pickupOffer}
                    otherEnd="drop-off"
                    clearable={tripType === 'one_way' || !fromAirport}
                    onChange={onPickupChange}
                    onQueryChange={setHotelQuery}
                    onNotListed={openNotListed}
                    browse={pickupOffer === 'hotels' ? browse : null}
                    onBrowsed={clearBrowse}
                  />
                </Field>
              </div>

              <div className="xfer-route-swap-wrap">
                <button
                  type="button"
                  className="xfer-route-swap"
                  onClick={swapDirection}
                  disabled={tripType === 'round_trip'}
                  aria-label="Swap pickup and drop-off"
                  title={tripType === 'round_trip' ? 'Round trips start at the airport' : 'Swap pickup and drop-off'}
                >
                  <ArrowLeftRight size={17} aria-hidden className="xfer-route-swap-h" />
                  <ArrowUpDown size={17} aria-hidden className="xfer-route-swap-v" />
                  <span className="xfer-route-swap-label">Swap</span>
                </button>
              </div>

              <div className="xfer-route-field">
                <Field label="Drop-off">
                  <PlacePicker
                    label="Drop-off location"
                    value={dropoffValue}
                    valueLabel={fromAirport && place ? endName : undefined}
                    offer={dropoffOffer}
                    otherEnd="pickup"
                    clearable={tripType === 'one_way' || fromAirport}
                    onChange={onDropoffChange}
                    onQueryChange={setHotelQuery}
                    onNotListed={openNotListed}
                    browse={dropoffOffer === 'hotels' ? browse : null}
                    onBrowsed={clearBrowse}
                  />
                </Field>
              </div>
            </div>

            <p className="xfer-route-note" aria-live="polite">
              {tripType === 'round_trip'
                ? 'Round trip: we meet you at Sangster, and bring you back for your flight home.'
                : fromAirport
                  ? 'One-way from the airport to your hotel. Going the other way? Tap Swap.'
                  : 'One-way from your hotel to the airport. Arriving instead? Tap Swap.'}
            </p>

            {/* For a place that is not on the list: "Find where you're
                staying" (PlaceFinder). A place within 3 km of a hotel we price
                becomes an ordinary quote for that hotel, carrying the place;
                anything else (Kingston, Port Antonio, the south coast, a
                place far from every hotel) goes to the hand-priced request,
                which never produces a quote. */}
            {!notListed && (
              <button
                type="button"
                onClick={() => openNotListed()}
                style={{
                  alignSelf: 'flex-start', background: 'none', border: 'none',
                  padding: '10px 0', minHeight: 44, cursor: 'pointer',
                  fontFamily: 'var(--font-dm-sans)', fontSize: 14, fontWeight: 600,
                  color: 'var(--text-secondary)', textDecoration: 'underline',
                  textUnderlineOffset: 3,
                }}
              >
                I don&rsquo;t see my hotel
              </button>
            )}

            {/* Mounted at all times, deliberately. A live region that appears
                in the same commit as its text is not announced, because there
                is no mutation for assistive tech to observe (WCAG 2.2 SC
                4.1.3). Keeping it here means the success message is written
                into a region that already exists. */}
            <div role="status" aria-live="polite" className="visually-hidden">
              {askState === 'sent'
                ? `Request sent. We will email a price for ${askForm.hotel} to ${askForm.email}.`
                : ''}
            </div>

            {notListed && !askByHand && (
              <PlaceFinder
                initialQuery={askForm.hotel}
                onPriced={onPlacePriced}
                onAskByHand={(text) => {
                  setAskForm((f) => ({ ...f, hotel: text }))
                  setAskState('idle')
                  setAskError(null)
                  setAskByHand(true)
                }}
              />
            )}
            {notListed && askByHand && <UnlistedHotelPanel
              form={askForm}
              setForm={setAskForm}
              state={askState}
              error={askError}
              website={askWebsite}
              setWebsite={setAskWebsite}
              onSubmit={submitHotelRequest}
              onReset={resetAsk}
              onBackToSearch={() => setAskByHand(false)}
            />}

            <Field label="Trip type">
              <div className="xfer-trip-toggles" role="group" aria-label="Trip type">
                <TripToggle
                  active={tripType === 'round_trip'}
                  onClick={() => chooseTripType('round_trip')}
                  title="Round-trip"
                  sub="Arrival + departure"
                  badge="10% off"
                />
                <TripToggle
                  active={tripType === 'one_way'}
                  onClick={() => chooseTripType('one_way')}
                  title="One-way"
                  sub="Single pickup"
                />
              </div>
            </Field>

            <Field label="Passengers">
              <div className="xfer-pax-row" role="group" aria-label="Passengers">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setPassengers((p) => Math.max(1, p - 1))}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 'var(--r-md)',
                    padding: 0,
                    fontSize: 16,
                  }}
                  aria-label="Remove passenger"
                >
                  −
                </button>
                <div
                  style={{
                    minWidth: 64,
                    height: 44,
                    borderRadius: 'var(--r-md)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-dm-sans)',
                    fontWeight: 700,
                    fontSize: 18,
                    color: 'var(--text-primary)',
                    background: '#fff',
                  }}
                >
                  {passengers}
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setPassengers((p) => Math.min(MAX_TRANSFER_PASSENGERS, p + 1))}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 'var(--r-md)',
                    padding: 0,
                    fontSize: 16,
                  }}
                  aria-label="Add passenger"
                >
                  +
                </button>
                <span className="xfer-pax-note">
                  {passengers > 4
                    ? `Priced per person for your party of ${passengers}.`
                    : 'One fare covers 1 to 4. Seats up to 7.'}{' '}
                  <Link href="/contact" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>
                    Groups of 8+ get a custom quote
                  </Link>
                  .
                </span>
              </div>
            </Field>

            {/* The fare is the answer to everything the guest just typed, and
                it appeared in complete silence: choosing a hotel repaints the
                number with no announcement, so a screen-reader user had to go
                hunting to find out what a transfer costs (SC 4.1.3). Mounted
                unconditionally, because a live region introduced in the same
                commit as its text is never announced. */}
            <div role="status" aria-live="polite" className="visually-hidden">
              {quote
                ? `${formatUsd(quote.priceUsd)} ${quote.tripType === 'round_trip' ? 'round trip' : 'one way'} to ${place ? `${endName}. ${pricedAsLine(place)}` : `${quote.destinationName}, zone ${quote.zone}, ${quote.zoneDuration}.`} ${quote.passengers > 4 ? `Price covers all ${quote.passengers} passengers.` : 'One fare covers 1 to 4 passengers.'}`
                : ''}
            </div>

            <div className="xfer-quote-readout">
              <div>
                {/* The label stays put once a fare appears. It used to be
                    replaced by the zone line, which left the number with
                    nothing naming it. Zone and drive time move below, where
                    they read as detail about the route rather than a heading. */}
                <p className="xfer-quote-readout-kicker">Your price</p>
                <p className="xfer-quote-readout-dest">
                  {quote ? (
                    <RouteText
                      text={tripType === 'round_trip'
                        ? `MBJ → ${place ? endName : quote.destinationName} → MBJ`
                        : fromAirport
                          ? `MBJ → ${place ? endName : quote.destinationName}`
                          : `${place ? endName : quote.destinationName} → MBJ`}
                    />
                  ) : 'Pick your hotel to see your fare.'}
                </p>
                {quote && place && (
                  <>
                    <p className="xfer-quote-readout-meta" style={{ marginTop: 4 }}>
                      {pricedAsLine(place)}
                    </p>
                    <p style={{ marginTop: 2 }}><span className="gmp-attr" translate="no">Google Maps</span></p>
                  </>
                )}
                {quote && !place && (
                  <p className="xfer-quote-readout-meta" style={{ marginTop: 4 }}>
                    Zone {quote.zone} &middot; {quote.zoneDuration}
                  </p>
                )}
              </div>
              <div className="xfer-quote-readout-price-block">
                <p className="xfer-quote-readout-price">
                  {quote ? formatUsd(quote.priceUsd) : '-'}
                </p>
                <p className="xfer-quote-readout-meta">
                  {tripType === 'round_trip' ? 'Round-trip' : 'One-way'} · {passengers > 4 ? `${passengers} passengers` : 'per vehicle'}
                </p>
              </div>
            </div>

            <button
              ref={bookRef}
              type="button"
              className="btn-primary"
              onClick={handleBook}
              disabled={!quote}
              style={{
                marginTop: 22,
                width: '100%',
                height: 52,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: '0.02em',
                opacity: quote ? 1 : 0.4,
                cursor: quote ? 'pointer' : 'not-allowed',
              }}
            >
              {quote ? <>Book for {formatUsd(quote.priceUsd)}<Arrow /></> : 'Select a destination to continue'}
            </button>

            <p
              style={{
                marginTop: 14,
                textAlign: 'center',
                fontFamily: 'var(--font-dm-sans)',
                fontSize: 13,
                color: 'var(--text-tertiary)',
              }}
            >
              <Clock size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} />
              Flexible cancellation within 48 hours of booking.
            </p>
            <DriverQuoteLine />
          </div>
        </div>
      </section>

      {hotel ? <HotelDetails hotel={hotel} trustItems={trustItems} /> : null}

      {/* Proof beside the booking decision (owner, Dec 12 2026). Phones put it
          after the trust strip (globals.css, .xfer-proof). */}
      <DriverReviews
        action={quote
          ? { label: `Book for ${formatUsd(quote.priceUsd)}`, onClick: handleBook }
          : { label: 'Get my price', onClick: () => scrollToQuote(true), arrow: 'up' }}
      />

      {hotel ? routesSection : null}

      {/* Phones put the quote card first; the trust strip follows it here. */}
      <section className="xfer-trust-mobile" aria-label="What is included">
        <div className="container xfer-trust-strip">
          {trustItems}
        </div>
      </section>

      {/* ───────────── WHY MAPL Tours (value prop) ───────────── */}
      <section className="xfer-why-section">
        <div className="container" style={{ maxWidth: 1100 }}>
          <div className="xfer-center-head">
            <Kicker centered>Why travel with us</Kicker>
            <h2 className="xfer-section-h2">
              The same road.{' '}
              <span style={{ fontStyle: 'italic', fontWeight: 500 }}>
                A very different ride.
              </span>
            </h2>
          </div>
          <div className="xfer-compare-grid">
            <CompareItem
              bold
              title="MAPL Tours Jamaica private transfer"
              items={[
                'Fixed zone price, paid up front',
                'Driver waits with your name at arrivals',
                'Flight tracking, no surcharge if you land late',
                'Air-conditioned private vehicle, your party only',
                'Flexible cancellation',
              ]}
            />
            <CompareItem
              title="Airport taxi queue"
              items={[
                'Metered or "airport fixed rate", often higher than you were quoted',
                'Wait in the queue after a long flight',
                'No flight tracking, your pickup time is fixed',
                'Vehicle condition varies; comfort not guaranteed',
                'No cancellation window',
              ]}
            />
          </div>

          {/* Our fare beside the taxi queue; a row loads that ride in the booking card. */}
          <div className="xfer-cmp">
            <div className="xfer-cmp-head">
              <h3 className="xfer-cmp-title">Round trip from the airport</h3>
              <p className="xfer-cmp-sub">One fare per vehicle for up to 4. Tap a ride to book it.</p>
            </div>
            <table className="xfer-cmp-table">
              <caption className="visually-hidden">Round trip from the airport: our flat fare and estimated airport taxi fares</caption>
              <thead>
                <tr>
                  <th scope="col">To</th>
                  <th scope="col">Our fare</th>
                  <th scope="col">Airport taxi*</th>
                  <td />
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROUTES.map((r) => (
                  // The whole row picks the ride; the button inside is what a keyboard reaches.
                  <tr key={r.destinationId} onClick={() => selectRoute(r.destinationId)}>
                    <th scope="row">
                      <button type="button" className="xfer-cmp-pick">
                        <span className="xfer-cmp-area">{r.area}</span>
                        <span className="xfer-cmp-hotel">{r.hotel}</span>
                        <span className="visually-hidden">, book this ride</span>
                      </button>
                    </th>
                    <td className="xfer-cmp-ours">{formatPrice(getTransferPrice(r.destinationId, 'round_trip') ?? 0)}</td>
                    <td className="xfer-cmp-taxi">{formatPrice(r.taxi[0])}–<wbr />{formatPrice(r.taxi[1])}</td>
                    <td className="xfer-cmp-go"><Arrow /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="xfer-cmp-note">
              *Taxi ranges are indicative, based on published airport taxi rates and
              what guests tell us they were quoted at the MBJ taxi queue. Your quote
              may be higher in peak season.
            </p>
          </div>
        </div>
      </section>

      {/* ───────────── WHERE ARE YOU HEADED ─────────────
          The area photos, as a looping row; a tap opens the booking box on
          that area (components/transfers/AreaCarousel). */}
      <AreaCarousel onPick={browseArea} />

      {/* ───────────── ROUTE GUIDE (long-tail SEO + conversion content) ───────────── */}
      <section className="xfer-routes-content" aria-label="Route guide, Montego Bay airport transfers">
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="xfer-center-head xfer-head-left">
            <Kicker>Route guide</Kicker>
            <h2 className="xfer-section-h2" style={{ marginTop: 8 }}>
              How to get from MBJ to{' '}
              <span style={{ fontStyle: 'italic', fontWeight: 500 }}>
                anywhere in Jamaica.
              </span>
            </h2>
          </div>

          <div className="xfer-route-list">
            <RouteSection
              id="mbj-to-negril"
              heading="MBJ to Negril private transfer"
              travel="Roughly 1h 30m along the A1, then the coast road past Lucea."
              price={getTransferPrice('sandals-negril', 'round_trip') ?? 0}
              cta="Quote this route"
              onCta={() => selectRoute('sandals-negril')}
              body="Sangster International (MBJ) is the airport most travelers flying to Negril use; Norman Manley (KIN) is on the wrong side of the island, three hours further. The drive is straightforward and scenic; the catch is that taxi fares at the MBJ queue climb in peak season. A pre-booked private transfer locks the price, skips the queue, and gets you to Seven Mile Beach in a private, air-conditioned minivan."
            />

            <RouteSection
              id="mbj-to-ocho-rios"
              heading="MBJ to Ocho Rios airport transfer"
              travel="About 1h 45m on the north-coast highway."
              price={getTransferPrice('sandals-ochi', 'round_trip') ?? 0}
              cta="Quote this route"
              onCta={() => selectRoute('sandals-ochi')}
              body="The north-coast highway carries you straight from Montego Bay to Ocho Rios. Sandals Ochi and Moon Palace sit a few minutes apart at the end of it. Round-trip is the way most travelers book; it is about 10% cheaper than two one-ways, you keep the same driver, and you skip the cab math twice."
            />

            <RouteSection
              id="montego-bay-airport-transfer"
              heading="Montego Bay airport transfer to your hotel"
              travel="Under 20 minutes from arrivals for most Montego Bay and Rose Hall hotels."
              price={zoneFromPrice('A', 'round_trip')}
              cta="Find your hotel"
              onCta={() => browseArea('Montego Bay')}
              body="Stay in Montego Bay or Rose Hall and you are on our shortest drives and lowest fares. Solo travelers get the same vehicle at the same price; it is per vehicle, not per passenger."
            />

            <RouteSection
              id="mbj-to-falmouth"
              heading="MBJ to Falmouth resort transfer"
              travel="About 35–45 minutes east on the highway."
              price={getTransferPrice('royalton-blue-water-trelawny', 'round_trip') ?? 0}
              cta="Quote this route"
              onCta={() => selectRoute('royalton-blue-water-trelawny')}
              body="Royalton Blue Waters and Excellence Oyster Bay both sit just outside Falmouth, in Trelawny. The drive is short and almost entirely highway. Cruise passengers boarding at the Falmouth Cruise Port pay the same fare: pick Falmouth Cruise Port in the fare box."
            />
          </div>

          <p className="xfer-routes-content-foot">
            Don’t see your hotel? <Link href="#quote" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>Book above</Link>{' '}
            or <Link href="/contact" style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}>request a custom route</Link> for Kingston or Port Antonio.
          </p>
        </div>
      </section>

      {/* ───────────── FAQ (also powers FAQPage schema) ───────────── */}
      <section className="xfer-faq-section">
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="xfer-center-head xfer-head-left">
            <Kicker>Good to know</Kicker>
            <h2 className="xfer-section-h2" style={{ marginTop: 8 }}>
              Frequently asked.
            </h2>
          </div>
          <div className="xfer-faq-list">
            {FAQS.map((f, i) => (
              <details key={i} className="xfer-faq-item">
                <summary>{f.q}</summary>
                <div className="xfer-faq-answer">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── EVERY FARE, per hotel ───────────── */}
      <FareTables onPick={selectRoute} />

      {/* ───────────── EVERY HOTEL PAGE, as links (/transfers only) ───────────── */}
      {hotelDirectory && <HotelDirectory towns={towns} />}

      {/* ───────────── FINAL CTA ───────────── */}
      <section className="xfer-final-cta">
        <div className="container" style={{ maxWidth: 820, textAlign: 'center' }}>
          <Kicker centered>Ready when you land</Kicker>
          <h2 className="xfer-section-h2" style={{ marginTop: 10 }}>
            Book in two minutes.{' '}
            <span style={{ fontStyle: 'italic', fontWeight: 500 }}>
              Cancel within 48 hours of booking.
            </span>
          </h2>
          <button
            type="button"
            className="btn-primary"
            onClick={() => scrollToQuote(true)}
            style={{
              marginTop: 24,
              height: 52,
              padding: '0 32px',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            Book now<Arrow />
          </button>
          <p
            style={{
              marginTop: 14,
              fontFamily: 'var(--font-dm-sans)',
              fontSize: 13,
              color: 'var(--text-tertiary)',
            }}
          >
            <Lock />
            Secure payment via Stripe · Flexible cancellation within 48 hrs of booking
          </p>
        </div>
      </section>

      {/* ───────────── Sticky mobile CTA ─────────────
           Quote selected → "Book · $X" goes straight to checkout.
           No quote yet → "Book now →" scrolls to the calculator.
           Hidden while a fare-card field has focus, and while the card is on
           screen with no fare yet (stickyHidden above). */}
      <div className="xfer-sticky-cta" role="region" aria-label="Booking shortcut" data-hidden={stickyHidden ? 'true' : undefined}>
        {quote ? (
          <>
            <div>
              <p className="xfer-sticky-dest">{place ? endName : quote.destinationName}</p>
              <p className="xfer-sticky-meta">
                {/* No 'Zone A' here (the rate card's word, nothing to a guest), and 'guest' over 'passenger', the hotel pages' word: both kept this line whole at 360px. */}
                {quote.tripType === 'round_trip' ? 'Round-trip' : 'One-way'} · {quote.passengers} {quote.passengers === 1 ? 'guest' : 'guests'}
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={handleBook}
              style={{ height: 46, padding: '0 20px', fontSize: 14, whiteSpace: 'nowrap' }}
            >
              Book · {formatUsd(quote.priceUsd)}
            </button>
          </>
        ) : (
          <>
            <div>
              <p className="xfer-sticky-dest">Airport transfer<span className="xfer-sticky-air"> · MBJ</span></p>
              <p className="xfer-sticky-meta">From {formatPrice(zoneFromPrice('A', 'one_way'))} · seats up to 7</p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => scrollToQuote(true)}
              style={{ height: 46, padding: '0 20px', fontSize: 14, whiteSpace: 'nowrap' }}
            >
              Book now<Arrow />
            </button>
          </>
        )}
      </div>

      {/* ───────────── Responsive CSS ───────────── */}
      <style jsx global>{`
        .xfer-hero {
          padding: 72px 20px 56px;
          border-bottom: 1px solid var(--border);
          background: #fff;
        }
        .xfer-hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
          gap: 56px;
          align-items: center;
        }
        .xfer-hero-copy { min-width: 0; }
        /* A hotel page's top and details (HotelTop, HotelDetails): one left edge with the 820px quote card. */
        .xfer-hero--hotel { padding: 48px 0 24px; }
        .xfer-crumbs { font-family: var(--font-dm-sans); font-size: 14px; color: var(--text-secondary); margin-bottom: 4px; }
        .xfer-crumbs a { display: inline-block; padding: 12px 0; color: var(--text-primary); text-decoration: underline; text-underline-offset: 3px; }
        .xfer-hero-h1--hotel { font-size: clamp(1.75rem, 3.4vw, 2.5rem); line-height: 1.12; margin-bottom: 12px; }
        .xfer-hotel-fare { font-family: var(--font-dm-sans); font-size: 17px; line-height: 1.55; color: var(--text-secondary); max-width: 640px; margin: 0; }
        .xfer-hotel-fare strong { color: var(--text-primary); font-weight: 700; }
        .xfer-hotel-note { display: inline-block; margin: 12px 0 0; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border-strong); font-family: var(--font-dm-sans); font-size: 14px; font-weight: 600; color: var(--text-primary); }
        .xfer-hotel-details { padding: 40px 0 16px; }
        .xfer-hotel-details-h2 { font-family: var(--font-dm-sans); font-size: 20px; font-weight: 700; color: var(--text-primary); margin: 0 0 12px; }
        .xfer-hotel-facts { margin: 0; padding-left: 20px; display: grid; gap: 8px; font-family: var(--font-dm-sans); font-size: 16px; line-height: 1.55; color: var(--text-secondary); max-width: 720px; }
        .xfer-hotel-facts a { display: inline-block; padding: 10px 0; color: var(--text-primary); font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
        .xfer-trust-strip--hotel { margin-top: 32px; }
        .xfer-hero-h1 {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: clamp(2rem, 5.2vw, 4rem);
          line-height: 1.03;
          letter-spacing: -0.025em;
          color: var(--text-primary);
          margin-bottom: 18px;
        }
        .xfer-hero-sub {
          font-family: var(--font-dm-sans);
          font-style: italic;
          font-size: clamp(1rem, 1.55vw, 1.25rem);
          color: var(--text-secondary);
          line-height: 1.55;
          max-width: 540px;
          margin-bottom: 28px;
        }
        .xfer-hero-cta-row {
          display: flex;
          align-items: center;
          gap: 20px;
          margin-bottom: 36px;
          flex-wrap: wrap;
        }
        .xfer-hero-rating {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .xfer-hero-rating-text {
          font-family: var(--font-dm-sans);
          font-size: 13px;
          color: var(--text-secondary);
          font-weight: 600;
        }
        .xfer-trust-strip {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
          padding-top: 28px;
          border-top: 1px solid var(--border);
        }
        /* Layout-critical rules (position/width/aspect-ratio/min-height and
           the mobile order) live in globals.css .xfer-hero-image so the hero
           box reserves its height in SSR HTML, no CLS. Cosmetic only here. */
        .xfer-hero-image {
          border-radius: var(--r-xl);
          overflow: hidden;
          box-shadow: var(--shadow-lg);
          border: 1px solid var(--border);
          background: var(--surface);
        }
        .xfer-hero-image-scrim {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, transparent 55%, rgba(0, 0, 0, 0.55) 100%);
        }
        .xfer-hero-image-caption {
          position: absolute;
          left: 20px;
          bottom: 20px;
          right: 20px;
          color: #fff;
        }
        .xfer-hero-image-caption-kicker {
          display: block;
          font-family: var(--font-dm-sans);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.78);
          margin-bottom: 4px;
        }
        .xfer-hero-image-caption p {
          font-family: var(--font-dm-sans);
          font-style: italic;
          font-weight: 500;
          font-size: 15px;
        }

        /* Hero price strip */
        .xfer-hero-price-strip {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          font-family: var(--font-dm-sans);
          font-size: 14px;
          color: var(--text-secondary);
          margin-bottom: 28px;
          align-items: center;
          font-feature-settings: 'tnum' 1;
        }
        .xfer-hero-price-strip strong {
          color: var(--text-primary);
          font-weight: 700;
          font-family: var(--font-dm-sans);
        }

        /* Popular routes section */
        .xfer-routes-section {
          padding: 40px 20px 16px;
        }
        .xfer-routes-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }
        .xfer-routes-h2 {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: clamp(1.15rem, 2vw, 1.4rem);
          letter-spacing: -0.01em;
          color: var(--text-primary);
        }
        .xfer-routes-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 14px;
        }
        .xfer-route-tile {
          position: relative;
          text-align: left;
          padding: 18px 20px 16px;
          border-radius: var(--r-lg);
          border: 1px solid var(--border);
          background: #fff;
          cursor: pointer;
          transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
          display: flex;
          flex-direction: column;
          gap: 10px;
          font-family: var(--font-dm-sans);
        }
        .xfer-route-tile:hover {
          transform: translateY(-3px);
          box-shadow: var(--shadow-md);
          border-color: var(--border-strong);
        }
        .xfer-route-tile-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 10px;
        }
        .xfer-route-tile-label {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: 16px;
          letter-spacing: -0.005em;
          color: var(--text-primary);
        }
        .xfer-route-tile-time {
          font-size: 13px;
          color: var(--text-tertiary);
          font-weight: 600;
          letter-spacing: 0.02em;
        }
        .xfer-route-tile-bottom {
          display: flex;
          align-items: baseline;
          gap: 6px;
        }
        .xfer-route-tile-from {
          font-size: 13px;
          color: var(--text-tertiary);
          letter-spacing: 0.18em;
          text-transform: uppercase;
          font-weight: 700;
        }
        .xfer-route-tile-price {
          font-family: var(--font-dm-sans);
          font-weight: 800;
          font-size: 26px;
          letter-spacing: -0.005em;
          color: var(--text-primary);
          font-feature-settings: 'tnum' 1;
        }
        .xfer-route-tile-rt {
          font-size: 13px;
          color: var(--text-tertiary);
        }
        .xfer-route-tile-cta {
          font-size: 13px;
          font-weight: 700;
          color: var(--text-primary);
          letter-spacing: 0.04em;
          margin-top: 2px;
        }

        /* Quote-card live activity strip */
        .xfer-quote-activity {
          margin-top: 12px;
          font-family: var(--font-dm-sans);
          font-size: 13px;
          color: var(--text-tertiary);
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .xfer-quote-activity-dot {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--emerald);
          box-shadow: 0 0 0 0 rgba(29, 122, 80, 0.45);
          /* Two pulses (4s), then still: motion that runs past five seconds
             beside the form needs a pause control (WCAG 2.2.2). */
          animation: maplPulse 2s ease-in-out 2;
        }
        @keyframes maplPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(29, 122, 80, 0.45); }
          50% { box-shadow: 0 0 0 6px rgba(29, 122, 80, 0); }
        }

        .xfer-quote-section { padding: 32px 20px 48px; }
        .xfer-quote-card {
          position: relative;
          border-radius: var(--r-xl);
          background: #fff;
          border: 1px solid var(--border);
          box-shadow: var(--shadow-lg);
          overflow: hidden;
          padding: 40px 36px 32px;
        }
        .xfer-quote-h2 {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: clamp(1.5rem, 2.4vw, 1.75rem);
          letter-spacing: -0.015em;
          margin-top: 8px;
          color: var(--text-primary);
        }
        .xfer-trip-toggles { display: flex; gap: 12px; }
        .xfer-route { display: grid; grid-template-columns: minmax(0, 1fr); }
        .xfer-route-field { min-width: 0; }
        .xfer-route-swap-wrap {
          display: flex;
          justify-content: center;
          margin: -6px 0 12px;
        }
        .xfer-route-swap {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 44px;
          min-width: 44px;
          padding: 0 16px;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: #fff;
          color: var(--text-secondary);
          font-family: var(--font-dm-sans);
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), background var(--dur-fast) var(--ease-out);
        }
        .xfer-route-swap:hover:not(:disabled) { border-color: var(--accent); color: var(--text-primary); background: var(--bg-warm); }
        .xfer-route-swap:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        .xfer-route-swap:disabled { opacity: 0.45; cursor: not-allowed; }
        .xfer-route-swap-h { display: none; }
        .xfer-route-swap-v { display: block; }
        .xfer-route-note {
          font-family: var(--font-dm-sans);
          font-size: 14px;
          line-height: 1.5;
          color: var(--text-tertiary);
          margin: -8px 0 18px;
        }
        @media (min-width: 720px) {
          .xfer-route {
            grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
            column-gap: 12px;
            align-items: end;
          }
          /* Sits level with the two inputs: Field keeps 18px under its
             control, the input is 50px tall, the button 44px. */
          .xfer-route-swap-wrap { margin: 0 0 21px; }
          .xfer-route-swap { width: 44px; padding: 0; }
          .xfer-route-swap-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
          .xfer-route-swap-h { display: block; }
          .xfer-route-swap-v { display: none; }
          .xfer-route-note { margin-top: -4px; }
        }
        .xfer-pax-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
        .xfer-pax-note {
          font-family: var(--font-dm-sans);
          font-size: 13px;
          color: var(--text-tertiary);
          margin-left: auto;
        }
        .xfer-quote-readout {
          margin-top: 28px;
          padding: 22px 24px;
          border-radius: var(--r-lg);
          background: var(--bg-warm);
          border: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          flex-wrap: wrap;
        }
        .xfer-quote-readout-kicker {
          font-family: var(--font-dm-sans);
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--text-tertiary);
          margin-bottom: 6px;
        }
        .xfer-quote-readout-dest {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: clamp(1rem, 1.6vw, 1.25rem);
          letter-spacing: -0.01em;
          color: var(--text-primary);
          line-height: 1.25;
        }
        .xfer-quote-readout-price-block { text-align: right; }
        .xfer-quote-readout-price {
          font-family: var(--font-dm-sans);
          font-weight: 800;
          font-size: clamp(2rem, 5vw, 2.625rem);
          letter-spacing: -0.01em;
          color: var(--text-primary);
          line-height: 1;
          font-feature-settings: 'tnum' 1;
        }
        .xfer-quote-readout-meta {
          font-family: var(--font-dm-sans);
          font-size: 13px;
          color: var(--text-tertiary);
          margin-top: 6px;
        }

        .xfer-why-section {
          padding: 72px 20px;
          background: var(--bg-warm);
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
        }
        .xfer-center-head {
          text-align: center;
          max-width: 640px;
          margin: 0 auto 40px;
        }
        .xfer-center-head.xfer-head-left { text-align: left; max-width: none; margin: 0 0 24px; }
        .xfer-section-h2 {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: clamp(1.75rem, 3vw, 2.4rem);
          letter-spacing: -0.02em;
          color: var(--text-primary);
          margin-top: 10px;
        }
        .xfer-section-sub {
          margin-top: 14px;
          font-family: var(--font-dm-sans);
          font-style: italic;
          font-size: 16px;
          color: var(--text-secondary);
          line-height: 1.55;
        }
        .xfer-compare-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
        }



        /* Route content section */
        .xfer-routes-content {
          padding: 72px 20px;
          background: #fff;
          border-top: 1px solid var(--border);
        }
        .xfer-route-list { display: flex; flex-direction: column; gap: 12px; }
        .xfer-route-fold {
          border: 1px solid var(--border);
          border-radius: var(--r-lg);
          background: var(--bg-warm);
          overflow: hidden;
          scroll-margin-top: 88px;
        }
        .xfer-route-fold[open] { background: #fff; border-color: var(--border-strong); }
        .xfer-route-fold summary {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          column-gap: 14px;
          padding: 16px 22px;
          cursor: pointer;
          list-style: none;
        }
        .xfer-route-fold summary::-webkit-details-marker { display: none; }
        .xfer-route-fold summary::after {
          content: '+';
          grid-column: 2;
          grid-row: 1 / span 2;
          align-self: center;
          font-family: var(--font-dm-sans);
          font-size: 22px;
          color: var(--text-tertiary);
          transition: transform 0.2s ease;
        }
        .xfer-route-fold[open] summary::after { transform: rotate(45deg); color: var(--gold); }
        .xfer-route-fold summary .xfer-route-block-h3 { grid-column: 1; margin: 0; }
        .xfer-route-fold summary .xfer-route-block-meta { grid-column: 1; margin: 4px 0 0; line-height: 1.5; }
        .xfer-route-fold summary strong { color: var(--text-primary); font-weight: 700; }
        .xfer-route-fold-body { padding: 0 22px 12px; }
        .xfer-route-block-h3 {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: clamp(1.15rem, 2vw, 1.4rem);
          letter-spacing: -0.01em;
          color: var(--text-primary);
        }
        .xfer-route-block-meta {
          font-family: var(--font-dm-sans);
          font-size: 13px;
          color: var(--text-tertiary);
          margin-bottom: 12px;
        }
        .xfer-route-block-body {
          font-family: var(--font-dm-sans);
          font-size: 15.5px;
          color: var(--text-secondary);
          line-height: 1.65;
          margin-bottom: 14px;
        }
        /* The underline is drawn with ::after rather than border-bottom so the
           button can carry vertical padding for a 44px touch target without
           pushing the rule away from the text. It measured 125x22 on a phone,
           under the 24px WCAG 2.2 target-size minimum, and well under a
           comfortable thumb. */
        .xfer-route-block-cta {
          position: relative;
          background: none;
          border: none;
          padding: 12px 0 10px;
          min-height: 44px;
          display: inline-flex;
          align-items: center;
          font-family: var(--font-dm-sans);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: var(--text-primary);
          cursor: pointer;
        }
        .xfer-route-block-cta::after {
          content: '';
          position: absolute;
          left: 0;
          /* Stops at the words: the drawn arrow after them is 1em plus its 0.3em margin. */
          right: 1.3em;
          bottom: 8px;
          height: 1px;
          background: currentColor;
        }
        .xfer-routes-content-foot {
          margin-top: 32px;
          font-family: var(--font-dm-sans);
          font-style: italic;
          font-size: 15px;
          color: var(--text-secondary);
          line-height: 1.55;
        }


        .xfer-faq-section { padding: 72px 20px; background: #fff; }
        .xfer-faq-list { display: flex; flex-direction: column; gap: 12px; }
        .xfer-faq-item {
          border: 1px solid var(--border);
          border-radius: var(--r-lg);
          background: var(--bg-warm);
          overflow: hidden;
        }
        .xfer-faq-item[open] { background: #fff; border-color: var(--border-strong); }
        .xfer-faq-item summary {
          cursor: pointer;
          padding: 18px 22px;
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: 16px;
          letter-spacing: -0.005em;
          color: var(--text-primary);
          list-style: none;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 14px;
        }
        .xfer-faq-item summary::-webkit-details-marker { display: none; }
        .xfer-faq-item summary::after {
          content: '+';
          font-family: var(--font-dm-sans);
          font-weight: 400;
          font-size: 22px;
          color: var(--text-tertiary);
          transition: transform 0.2s ease;
          flex-shrink: 0;
        }
        .xfer-faq-item[open] summary::after {
          transform: rotate(45deg);
          color: var(--gold);
        }
        .xfer-faq-answer {
          padding: 0 22px 20px;
          font-family: var(--font-dm-sans);
          font-size: 15px;
          line-height: 1.65;
          color: var(--text-secondary);
        }

        .xfer-final-cta {
          padding: 88px 20px;
          border-top: 1px solid var(--border);
          background: var(--bg-warm);
        }

        .xfer-sticky-cta {
          display: none;
          position: fixed;
          left: 16px;
          right: 16px;
          /* viewport-fit=cover puts the page under the home indicator; keep
             the bar (and its Book button) above it. */
          bottom: calc(16px + env(safe-area-inset-bottom, 0px));
          z-index: 40;
          background: #fff;
          border: 1px solid var(--border-strong);
          box-shadow: var(--shadow-xl);
          border-radius: var(--r-lg);
          padding: 12px 14px 12px 18px;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .xfer-sticky-dest {
          font-family: var(--font-dm-sans);
          font-weight: 700;
          font-size: 14.5px;
          letter-spacing: -0.005em;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 180px;
        }
        .xfer-sticky-meta {
          font-family: var(--font-dm-sans);
          font-size: 13px;
          color: var(--text-tertiary);
          margin-top: 2px;
        }

        .xfer-trust-mobile { display: none; }
        @media (max-width: 900px) {
          /* Phones: the quote card is the first thing after the headline.
             Hotjar showed visitors scrolling 3.7 screens of photo, trust
             bullets and route tiles before they could type a hotel. */
          .xfer-page { display: flex; flex-direction: column; }
          .xfer-page > .xfer-hero { order: 0; }
          .xfer-page > .xfer-quote-section { order: 1; }
          .xfer-page > .xfer-trust-mobile { order: 2; }
          /* 3 is the reviews block, .xfer-proof, ordered in globals.css. */
          .xfer-page > .xfer-routes-section { order: 4; }
          .xfer-page > .xfer-why-section { order: 5; }
          /* 6 is the area row, .xfer-areas, ordered in globals.css. */
          .xfer-page > .xfer-routes-content { order: 8; }
          .xfer-page > .xfer-faq-section { order: 9; }
          .xfer-page > .fare-section { order: 10; }
          .xfer-page > .xfer-final-cta { order: 11; }
          .xfer-hero-image,
          .xfer-hero-price-strip,
          .xfer-hero-cta-row,
          .xfer-trust-strip--hero { display: none; }
          /* Side gutters come from .container alone (16px on a phone, 24px
             from 768px), the same edge the checkout card sits on. The
             sections used to add 16 to 20px of their own, so cards sat 32px
             in while the checkout's sat at 16. */
          .xfer-trust-mobile { display: block; padding: 8px 0 24px; }
          .xfer-trust-mobile .xfer-trust-strip { margin-top: 0; }
          .xfer-hero { padding: 28px 0 8px; border-bottom: 0; }
          .xfer-routes-content { padding: 56px 0; }
          .xfer-hero-sub { margin-bottom: 0; }
          .xfer-quote-section { padding-top: 16px; }
          .xfer-page > .xfer-hotel-details { order: 2; }
          .xfer-hero--hotel { padding: 16px 0 0; }
          /* Beats the phone size the generic hero heading gets, wherever that rule sits: two lines, not three. */
          .xfer-hero-h1.xfer-hero-h1--hotel { font-size: 1.75rem; line-height: 1.15; }
          .xfer-hotel-fare { font-size: 16px; }
          .xfer-hotel-details { padding: 24px 0 8px; }
          .xfer-trust-strip--hotel { display: none; }
          .xfer-hero-grid { grid-template-columns: minmax(0, 1fr); gap: 32px; }
          /* .xfer-hero-image mobile aspect-ratio + order:-1 are in globals.css */
          .xfer-trust-strip { gap: 16px; }
          .xfer-quote-section { padding: 40px 0 32px; }
          .xfer-quote-card { padding: 28px 20px 24px; }
          .xfer-why-section,
          .xfer-faq-section,
          .xfer-final-cta { padding: 56px 0; }
          .xfer-compare-grid { grid-template-columns: minmax(0, 1fr); gap: 14px; }
        }
        @media (max-width: 360px) {
          /* The narrowest phones: keep the sticky bar's words whole beside its button. */
          .xfer-sticky-cta { padding: 10px 10px 10px 14px; gap: 8px; }
          .xfer-sticky-cta .btn-primary { padding: 0 14px !important; }
        }
        @media (max-width: 340px) {
          /* 320px: the airport's name fits its box, and the sticky bar's two
             lines stay whole, without making any type smaller. */
          .xfer-quote-card { padding-left: 14px; padding-right: 14px; }
          .xfer-quote-card .field-input.pp-input { padding-right: 36px; }
          .xfer-sticky-air { display: none; }
          .xfer-sticky-cta { gap: 6px; }
          .xfer-sticky-cta .btn-primary { padding: 0 12px !important; }
        }
        @media (max-width: 600px) {
          .xfer-hero-h1 { font-size: 2.1rem; }
          .xfer-trust-strip { grid-template-columns: minmax(0, 1fr); }
          .xfer-trip-toggles { flex-direction: column; }
          .xfer-pax-note { margin-left: 0; flex-basis: 100%; }
          .xfer-quote-readout { flex-direction: column; align-items: flex-start; }
          .xfer-quote-readout-price-block { text-align: left; }
          .xfer-sticky-cta { display: flex; }
          .xfer-sticky-cta[data-hidden='true'] { display: none; }
          .xfer-contact-cta { flex-direction: column; align-items: flex-start; }
          .xfer-final-cta { padding-bottom: 120px; }
          .xfer-routes-section { padding: 28px 0 8px; }
          .xfer-hero-price-strip { font-size: 13px; }
        }
      `}</style>
    </div>
  )
}


/* ───────────── PRIMITIVES ───────────── */

function Kicker({
  children,
  centered = false,
}: {
  children: React.ReactNode
  centered?: boolean
}) {
  return (
    <p
      style={{
        display: centered ? 'block' : 'inline-block',
        margin: 0,
        fontFamily: 'var(--font-dm-sans)',
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: '0.22em',
        textTransform: 'uppercase',
        color: 'var(--gold-text)',
        textAlign: centered ? 'center' : 'left',
      }}
    >
      {children}
    </p>
  )
}

/**
 * Shown when a visitor picks "I don't see my hotel".
 *
 * Deliberately NOT a booking. An unlisted property has no zone, so it has no
 * price, and inventing one would either undercharge the driver or overcharge
 * the guest. This asks two questions and hands the enquiry to a human via the
 * existing /api/contact route — no quote, no cart write, no PaymentIntent.
 */
function UnlistedHotelPanel({
  form, setForm, state, error, website, setWebsite, onSubmit, onReset, onBackToSearch,
}: {
  form: { hotel: string; email: string }
  setForm: (f: { hotel: string; email: string }) => void
  state: 'idle' | 'sending' | 'sent'
  error: string | null
  website: string
  setWebsite: (v: string) => void
  onSubmit: (e: React.FormEvent) => void
  onReset: () => void
  /** Back to "Find where you're staying", for a guest who came here by mistake. */
  onBackToSearch?: () => void
}) {
  const hotelId = useId()
  const emailId = useId()

  const panelStyle: React.CSSProperties = {
    marginBottom: 18,
    padding: 16,
    borderRadius: 'var(--r-md)',
    background: 'var(--bg-warm)',
    border: '1px solid var(--border)',
  }

  // No live-region role on this branch: the announcement is made by the
  // always-mounted region in the parent, which assistive tech can observe.
  if (state === 'sent') {
    return (
      <div className="animate-fade-up xfer-unlisted-panel" style={panelStyle}>
        <p style={{
          fontFamily: 'var(--font-dm-sans)', fontSize: 14, fontWeight: 600,
          color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6,
        }}>
          <Check size={16} color="var(--gold-text)" aria-hidden="true" />
          Got it, we&rsquo;re on it
        </p>
        <p style={{
          fontFamily: 'var(--font-dm-sans)', fontSize: 14, lineHeight: 1.55,
          color: 'var(--text-secondary)', margin: 0,
        }}>
          We&rsquo;ll work out the flat price for {form.hotel || 'your hotel'} and email{' '}
          {form.email} within a day. Nothing has been booked or charged.
        </p>
        {/* Without this the success screen is terminal: a guest with two
            properties to price would have to reload the page. */}
        <button
          type="button"
          onClick={onReset}
          style={{
            marginTop: 12,
            minHeight: 44,
            padding: '0 2px',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'var(--font-dm-sans)',
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--gold-text)',
            textDecoration: 'underline',
            textUnderlineOffset: 3,
          }}
        >
          Ask about another hotel
        </button>
      </div>
    )
  }

  return (
    <form className="animate-fade-up xfer-unlisted-panel" style={panelStyle} onSubmit={onSubmit} noValidate={false}>
      <p style={{
        fontFamily: 'var(--font-dm-sans)', fontSize: 14, fontWeight: 600,
        color: 'var(--text-primary)', marginBottom: 4,
      }}>
        Tell us where you&rsquo;re staying
      </p>
      <p style={{
        fontFamily: 'var(--font-dm-sans)', fontSize: 14, lineHeight: 1.55,
        color: 'var(--text-secondary)', marginBottom: 14,
      }}>
        We drive the whole island. If it&rsquo;s not in the list we&rsquo;ll price it by
        hand and email you a flat rate, usually the same day.
      </p>

      <label htmlFor={hotelId} style={labelStyle}>Hotel, villa or address</label>
      <input
        id={hotelId}
        className="field-input"
        type="text"
        required
        autoComplete="off"
        value={form.hotel}
        onChange={(e) => setForm({ ...form, hotel: e.target.value })}
        placeholder="e.g. Samsara Cliff Resort, West End Road"
        style={askInputStyle}
      />

      <label htmlFor={emailId} style={{ ...labelStyle, marginTop: 12 }}>
        Where we send the price
      </label>
      <input
        id={emailId}
        className="field-input"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
        placeholder="you@email.com"
        style={askInputStyle}
      />

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <input
        type="text" name="mapl_hp_field" tabIndex={-1} autoComplete="off"
        data-1p-ignore="true" data-lpignore="true" data-form-type="other"
        value={website} onChange={(e) => setWebsite(e.target.value)}
        aria-hidden="true"
        // display:none, not off-screen: an off-screen field was autofilled with the visitor's email (Oct 26 2026)
        hidden
        style={{ display: 'none' }}
      />

      {error && (
        <p role="alert" style={{
          fontFamily: 'var(--font-dm-sans)', fontSize: 14, lineHeight: 1.5,
          // Matches the error red already used in the email templates.
          // 6.25:1 on --bg-warm (#FAF9F7), comfortably past WCAG AA.
          color: '#B42318', marginTop: 12, marginBottom: 0,
        }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        className="btn-primary"
        disabled={state === 'sending'}
        style={{
          marginTop: 14,
          width: '100%',
          minHeight: 46,
          fontSize: 15,
          opacity: state === 'sending' ? 0.65 : 1,
          cursor: state === 'sending' ? 'progress' : 'pointer',
        }}
      >
        {state === 'sending' ? 'Sending…' : 'Ask for a price'}
      </button>
      {onBackToSearch && (
        <button type="button" className="pf-ask pf-ask-link" onClick={onBackToSearch}>
          Search for it on the map instead
        </button>
      )}
    </form>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: 'var(--font-dm-sans)',
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--text-secondary)',
  marginBottom: 6,
}

// 16px keeps iOS Safari from zooming the viewport on focus.
//
// The fill and border are both overridden on purpose. `.field-input` is warm
// (--bg-warm) so it reads as a recess against the white quote card, but this
// panel is itself warm, so the default field dissolves into it: the fills are
// identical and the only boundary left is a --border hairline at 1.23:1.
// White fill alone does not fix that (1.05:1 against the panel), so the
// boundary is carried by an explicit border instead: #8B8A88 measures 3.28:1
// against the panel and 3.45:1 against the fill, clearing WCAG 2.2 SC 1.4.11.
// Focus still reads distinctly through .field-input:focus's accent ring.
const askInputStyle: React.CSSProperties = {
  height: 46,
  fontSize: 16,
  background: '#fff',
  border: '1px solid #8B8A88',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  // Stable, unique id so the <label> is programmatically tied to its control
  // (WCAG 4.1.2 / axe select-name). We clone the child to inject the id,
  // for the Destination <select> this gives it an accessible name.
  const id = useId()
  const control = isValidElement(children)
    ? cloneElement(children as React.ReactElement, { id })
    : children
  return (
    <div style={{ marginBottom: 18 }}>
      <label
        htmlFor={id}
        style={{
          display: 'block',
          fontFamily: 'var(--font-dm-sans)',
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--text-secondary)',
          marginBottom: 8,
        }}
      >
        {label}
      </label>
      {control}
    </div>
  )
}

function TripToggle({
  active,
  onClick,
  title,
  sub,
  badge,
}: {
  active: boolean
  onClick: () => void
  title: string
  sub: string
  badge?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      // Which of the two is chosen, for a screen reader and a browsing agent;
      // the colour alone said it only to someone looking.
      aria-pressed={active}
      style={{
        flex: 1,
        padding: '14px 18px',
        borderRadius: 'var(--r-md)',
        border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
        background: active ? 'var(--accent)' : '#fff',
        color: active ? '#fff' : 'var(--text-primary)',
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease',
        position: 'relative',
      }}
    >
      <span
        style={{
          display: 'block',
          fontFamily: 'var(--font-dm-sans)',
          fontWeight: 700,
          fontSize: 15,
          letterSpacing: '-0.005em',
          marginBottom: 2,
        }}
      >
        {title}
      </span>
      <span
        style={{
          display: 'block',
          fontFamily: 'var(--font-dm-sans)',
          fontSize: 13,
          color: active ? 'rgba(255,255,255,0.7)' : 'var(--text-tertiary)',
        }}
      >
        {sub}
      </span>
      {/* The badge comes last in the DOM (it is absolutely positioned, so it
          still sits on the top edge): the button's name then starts with its
          visible label, "Round-trip", not "10% off". */}
      {badge && (
        <span
          style={{
            position: 'absolute',
            top: -9,
            right: 10,
            fontFamily: 'var(--font-dm-sans)',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            background: 'var(--gold-text)',
            color: '#fff',
            padding: '3px 8px',
            borderRadius: 9999,
          }}
        >
          {badge}
        </span>
      )}
    </button>
  )
}

function TrustItem({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode
  title: string
  body: string
}) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <span
        style={{
          flexShrink: 0,
          width: 34,
          height: 34,
          borderRadius: 10,
          background: 'var(--bg-warm)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--accent)',
        }}
      >
        {icon}
      </span>
      <div>
        <p
          style={{
            fontFamily: 'var(--font-dm-sans)',
            fontWeight: 700,
            fontSize: 14,
            letterSpacing: '-0.005em',
            color: 'var(--text-primary)',
            marginBottom: 2,
          }}
        >
          {title}
        </p>
        <p
          style={{
            fontFamily: 'var(--font-dm-sans)',
            fontSize: 13,
            color: 'var(--text-tertiary)',
            lineHeight: 1.5,
          }}
        >
          {body}
        </p>
      </div>
    </div>
  )
}

function CompareItem({
  title,
  items,
  bold,
}: {
  title: string
  items: string[]
  bold?: boolean
}) {
  return (
    <div
      style={{
        padding: '26px 28px',
        borderRadius: 'var(--r-xl)',
        background: bold ? '#fff' : 'var(--surface)',
        border: bold ? '1px solid var(--border-strong)' : '1px solid var(--border)',
        boxShadow: bold ? 'var(--shadow-sm)' : 'none',
        // No container opacity on the muted (taxi) card, it dimmed the body
        // text below WCAG AA (4.22:1). The de-emphasis is already carried by
        // the surface background + no shadow.
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-dm-sans)',
          fontWeight: 700,
          fontSize: 17,
          letterSpacing: '-0.01em',
          color: 'var(--text-primary)',
          marginBottom: 16,
        }}
      >
        {title}
      </p>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((item, i) => (
          <li
            key={i}
            style={{
              display: 'flex',
              gap: 10,
              fontFamily: 'var(--font-dm-sans)',
              fontSize: 14,
              color: 'var(--text-secondary)',
              lineHeight: 1.55,
            }}
          >
            <span
              style={{
                flexShrink: 0,
                marginTop: 3,
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: bold ? 'var(--emerald-dim)' : 'transparent',
                color: bold ? 'var(--emerald)' : 'var(--text-tertiary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {bold ? <Check size={12} /> : '·'}
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}


function Lock() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }}
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}


/**
 * Live social proof from real bookings, via /api/transfers/activity.
 * Tiered: the strongest claim the actual numbers make true, or nothing.
 * Never invented: every figure shown is a database count.
 */
function LiveActivityLine() {
  const [line, setLine] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/transfers/activity')
      .then((r) => (r.ok ? r.json() : null))
      .then((a) => {
        if (!alive || !a) return
        const ago = (min: number) =>
          min < 60 ? `${min} minutes ago`
          : min < 36 * 60 ? `${Math.round(min / 60)} hours ago`
          : `${Math.round(min / 1440)} days ago`
        if (a.count24h >= 2 && a.lastAgoMin != null) {
          setLine(`${a.count24h} transfers booked in the last 24 hours · last one ${ago(a.lastAgoMin)}`)
        } else if (a.lastAgoMin != null && a.lastAgoMin < 4320 && a.lastHotel) {
          setLine(`Latest booking: ${a.lastTrip} to ${a.lastHotel} · ${ago(a.lastAgoMin)}`)
        } else if (a.count30d >= 2) {
          setLine(`${a.count30d} transfers booked in the last 30 days`)
        } else if (a.lastAgoMin != null && a.lastHotel) {
          setLine(`Latest booking: ${a.lastTrip} to ${a.lastHotel}`)
        }
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])
  if (!line) return null
  return (
    <p className="xfer-quote-activity">
      <span className="xfer-quote-activity-dot" aria-hidden />
      {line}
    </p>
  )
}

function RouteSection({
  id,
  heading,
  travel,
  price,
  body,
  cta,
  onCta,
}: {
  id: string
  heading: string
  travel: string
  price: number
  body: string
  cta: string
  onCta: () => void
}) {
  const { formatPrice } = useI18n()
  return (
    <details id={id} className="xfer-route-fold">
      <summary>
        <h3 className="xfer-route-block-h3">{heading}</h3>
        <span className="xfer-route-block-meta">
          <strong>From {formatPrice(price)}</strong> round trip · {travel}
        </span>
      </summary>
      <div className="xfer-route-fold-body">
        <p className="xfer-route-block-body">{body}</p>
        <button type="button" className="xfer-route-block-cta" onClick={onCta}>
          {cta}<Arrow />
        </button>
      </div>
    </details>
  )
}
