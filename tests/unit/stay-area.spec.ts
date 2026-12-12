import { describe, test, expect, beforeEach } from 'vitest'
import { useCartStore } from '../../lib/cart'
import { useTripNotice } from '../../lib/trip-notice'
import { addTourToTrip, addPackageToTrip } from '../../lib/add-to-trip'
import { experiences, singleExperiences, packageExperiences, isZonePriced, zonesSold, tourPrice } from '../../lib/experiences'
import { TOUR_ZONES, type TourZone } from '../../lib/tour-zones'
import { zoneOfPickup } from '../../lib/tour-zone-of'
import { DESTINATIONS } from '../../lib/airport-transfers'
import { areaPickups, isAreaPickup } from '../../lib/area-pickups'
import {
  shownPrice, orderForArea, needsAreaFirst, minutesFromArea, shownCheckoutZone,
  notSoldFromLine, askPriceHref, useAreaAsk,
} from '../../lib/stay-area'

/**
 * Where the guest is staying (lib/stay-area), Nov 30 2026. No tour had ever
 * been paid for, and the tour pages printed each tour's cheapest area as its
 * price while most guests stay where it costs more. The site now asks once,
 * at the first add of a tour priced by area, and every page shows that
 * area's own price; checkout still prices from the pickup.
 */
const s = () => useCartStore.getState()
const byId = (id: number) => experiences.find((e) => e.id === id)!
const dunns = byId(1)
const rafting = byId(3)
const ricks = byId(14)
const flat = singleExperiences.find((e) => !isZonePriced(e.pricing))!
const fits = { allowed: true }
// A tour that cannot join the day in the cart: its add books it in that day's place.
const replaces = { allowed: false }
// The catalogue's package priced by area (the both-falls day). Asserted where it is used, never skipped.
const zonedDay = packageExperiences.find((p) => isZonePriced(p.pricing))!

/**
 * What a tap on one of the sheet's area rows does (components/AreaSheet's
 * `choose`, minus the <dialog> element): remember the area, close the
 * question, then let the add the guest started finish.
 */
function chooseArea(zone: TourZone) {
  const ask = useAreaAsk.getState().ask!
  s().setStayArea(zone)
  useAreaAsk.getState().close()
  ask.then?.(zone)
}

beforeEach(() => {
  s().clearCart()
  // clearCart keeps the area on purpose, so each test starts with none.
  useCartStore.setState({ stayArea: null })
  useTripNotice.getState().clear()
  useAreaAsk.getState().close()
})

describe('the price a page shows', () => {
  test('before the guest has said: the catalogue figure, as before', () => {
    for (const e of experiences) {
      expect(shownPrice(e, null)).toEqual({ amount: e.price, exact: false, notSold: false })
    }
  })

  test("once they have: the area's own price, the one checkout charges for that party, with no From", () => {
    expect(shownPrice(dunns, 'montego_bay')).toEqual({ amount: 335, exact: true, notSold: false })
    expect(shownPrice(dunns, 'negril')).toEqual({ amount: 478, exact: true, notSold: false })
    expect(shownPrice(dunns, 'ocho_rios')).toEqual({ amount: 228, exact: true, notSold: false })
    for (const e of experiences.filter((x) => isZonePriced(x.pricing))) {
      for (const z of zonesSold(e.pricing)) {
        expect(shownPrice(e, z).amount).toBe(tourPrice(e.pricing, 1, z))
      }
    }
  })

  test("the cheapest area's price is the From figure every page printed", () => {
    for (const e of experiences.filter((x) => isZonePriced(x.pricing))) {
      const cheapest = Math.min(...zonesSold(e.pricing).map((z) => shownPrice(e, z).amount))
      expect(cheapest).toBe(e.price)
    }
  })

  test('a tour not booked online from the area says so', () => {
    expect(shownPrice(ricks, 'ocho_rios').notSold).toBe(true)
    expect(shownPrice(ricks, 'negril')).toMatchObject({ exact: true, notSold: false })
    expect(notSoldFromLine(ricks.title, 'ocho_rios')).toBe(`${ricks.title} isn't booked online from Ocho Rios. Write to contact@mapltours.com and we will send you a price.`)
    expect(askPriceHref(ricks.title, 'ocho_rios')).toBe(`mailto:contact@mapltours.com?subject=${encodeURIComponent(`Price for ${ricks.title} from Ocho Rios`)}`)
  })

  test('a tour with one price everywhere never changes', () => {
    for (const z of TOUR_ZONES) expect(shownPrice(flat, z)).toEqual({ amount: flat.price, exact: false, notSold: false })
  })
})

describe('asking where the guest is staying', () => {
  test('only for a tour priced by area, and only while the area is unknown', () => {
    expect(needsAreaFirst(dunns, null)).toBe(true)
    expect(needsAreaFirst(dunns, 'negril')).toBe(false)
    expect(needsAreaFirst(flat, null)).toBe(false)
  })

  test('the first add of a tour priced by area opens the question and adds nothing yet', () => {
    expect(addTourToTrip(dunns, fits, { placement: 'reel', checkout: false })).toBe('asking')
    expect(s().items).toEqual([])
    expect(useAreaAsk.getState().ask?.exp.id).toBe(dunns.id)
    expect(useAreaAsk.getState().ask?.from).toBe('add')
  })

  test('choosing an area finishes the add, and the caller hears how it went', () => {
    const later: string[] = []
    addTourToTrip(dunns, fits, { placement: 'reel', checkout: false, onLater: (r) => later.push(r) })
    const ask = useAreaAsk.getState().ask!
    s().setStayArea('montego_bay')
    useAreaAsk.getState().close()
    ask.then!('montego_bay')
    expect(later).toEqual(['added'])
    expect(s().items.map((i) => i.id)).toEqual([dunns.id])
    expect(useTripNotice.getState().notice?.text).toMatch(/^Added for /)
  })

  test('the add runs first, and the caller hears once, after it, with the cart already changed', () => {
    const heard: { result: string; ids: number[] }[] = []
    addTourToTrip(dunns, fits, {
      placement: 'reel',
      checkout: false,
      onLater: (r) => heard.push({ result: r, ids: s().items.map((i) => i.id) }),
    })
    chooseArea('montego_bay')
    expect(heard).toEqual([{ result: 'added', ids: [dunns.id] }])
  })

  // ExpCard (the home and explore grids) and MobileShort (the phone rail) pass
  // no onLater, because they have nothing to do afterwards. The first version
  // wrote the resume as `opts.onLater?.(resume())`, and an optional call never
  // evaluates its argument when there is no function: from Nov 30 2026 until
  // it was fixed, a guest who tapped + on a tour card, said where they were
  // staying, and got no tour and not a word. The add must never depend on
  // someone listening for how it went.
  describe('with no one listening (the tour cards and the phone rail)', () => {
    test('choosing an area finishes the add, with the notice a card add shows', () => {
      expect(addTourToTrip(dunns, fits, { placement: 'page', checkout: true })).toBe('asking')
      expect(s().items).toEqual([])
      chooseArea('montego_bay')
      expect(s().items.map((i) => i.id)).toEqual([dunns.id])
      const notice = useTripNotice.getState().notice
      expect(notice?.text).toMatch(/^Added for .+\. You can change the day at checkout\.$/)
      expect(notice).toMatchObject({ checkout: true, placement: 'page' })
      expect(typeof notice?.undo).toBe('function')
    })

    test('Undo takes the tour out and calls back, so the card can take focus', () => {
      let undone = 0
      addTourToTrip(dunns, fits, { placement: 'page', checkout: true, onUndo: () => { undone += 1 } })
      chooseArea('montego_bay')
      useTripNotice.getState().notice!.undo!()
      expect(s().items).toEqual([])
      expect(undone).toBe(1)
    })

    test("a card that books in the day's place does so after the area too, and says so", () => {
      s().addItem(flat)
      expect(addTourToTrip(dunns, replaces, { placement: 'page', checkout: true })).toBe('asking')
      expect(s().items.map((i) => i.id)).toEqual([flat.id])
      chooseArea('montego_bay')
      expect(s().items.map((i) => i.id)).toEqual([dunns.id])
      expect(useTripNotice.getState().notice?.text).toBe(`Booked in place of ${flat.title}.`)
    })

    test('an area the tour is not booked online from: nothing is added, and the notice says where to write', () => {
      addTourToTrip(ricks, fits, { placement: 'page', checkout: true })
      chooseArea('ocho_rios')
      expect(s().items).toEqual([])
      expect(useTripNotice.getState().notice?.text).toBe(notSoldFromLine(ricks.title, 'ocho_rios'))
    })

    test('a ready-made day is added too', () => {
      expect(zonedDay).toBeDefined()
      const zone = zonesSold(zonedDay.pricing)[0]
      expect(addPackageToTrip(zonedDay, { placement: 'page', checkout: true })).toBe('asking')
      expect(s().items).toEqual([])
      chooseArea(zone)
      expect(s().items.map((i) => i.id)).toEqual([zonedDay.id])
      expect(useTripNotice.getState().notice?.text).toMatch(/^Added for /)
    })

    test('a ready-made day booked after the area replaces the tours in the cart, and says so', () => {
      s().addItem(flat)
      addPackageToTrip(zonedDay, { placement: 'page', checkout: true })
      chooseArea(zonesSold(zonedDay.pricing)[0])
      expect(s().items.map((i) => i.id)).toEqual([zonedDay.id])
      expect(useTripNotice.getState().notice?.text).toBe(`Booked in place of ${flat.title}.`)
    })
  })

  test('an area the tour is not booked online from: the caller who is listening hears "blocked"', () => {
    const later: string[] = []
    addTourToTrip(ricks, fits, { placement: 'reel', checkout: false, onLater: (r) => later.push(r) })
    chooseArea('ocho_rios')
    expect(later).toEqual(['blocked'])
    expect(s().items).toEqual([])
  })

  test('an answer given twice adds the tour once', () => {
    const later: string[] = []
    addTourToTrip(dunns, fits, { placement: 'page', checkout: true, onLater: (r) => later.push(r) })
    const ask = useAreaAsk.getState().ask!
    s().setStayArea('montego_bay')
    useAreaAsk.getState().close()
    ask.then!('montego_bay')
    ask.then!('montego_bay')
    expect(s().items.map((i) => i.id)).toEqual([dunns.id])
    // The first answer added it; the second must not add it again (what the listener hears for it is not the point).
    expect(later[0]).toBe('added')
    expect(later.filter((r) => r === 'added')).toHaveLength(1)
  })

  test('closing the question adds nothing', () => {
    addTourToTrip(dunns, fits, { placement: 'reel', checkout: false })
    useAreaAsk.getState().close()
    expect(s().items).toEqual([])
  })

  test('once the area is known it is never asked again', () => {
    s().setStayArea('negril')
    expect(addTourToTrip(rafting, fits, { placement: 'page', checkout: true })).toBe('added')
    expect(useAreaAsk.getState().ask).toBeNull()
  })

  test('a tour with one price everywhere is added at once, area or not', () => {
    expect(addTourToTrip(flat, fits, { placement: 'page', checkout: true })).toBe('added')
    expect(useAreaAsk.getState().ask).toBeNull()
  })

  test('a tour not booked online from the area is not added, and the notice says where to write', () => {
    s().setStayArea('ocho_rios')
    expect(addTourToTrip(ricks, fits, { placement: 'reel', checkout: false })).toBe('blocked')
    expect(s().items).toEqual([])
    expect(useTripNotice.getState().notice?.text).toBe(notSoldFromLine(ricks.title, 'ocho_rios'))
  })

  test('the same for a ready-made day priced by area', () => {
    // Never skipped: a catalogue with no such day would otherwise pass this silently.
    expect(zonedDay).toBeDefined()
    expect(addPackageToTrip(zonedDay, { placement: 'page', checkout: true })).toBe('asking')
    expect(s().items).toEqual([])
  })
})

describe('the cart keeps the answer', () => {
  test('choosing an area clears a checkout pickup from another area, and keeps one in the same area', () => {
    useCartStore.setState({ pickup: 'Riu Negril', pickupZone: 'negril', dropoff: 'Riu Negril' })
    s().setStayArea('negril')
    expect(s().pickup).toBe('Riu Negril')
    s().setStayArea('ocho_rios')
    expect(s()).toMatchObject({ stayArea: 'ocho_rios', pickup: '', pickupArea: '', pickupZone: null, dropoff: '' })
  })

  test('a booking does not move the guest: clearCart keeps the area', () => {
    s().setStayArea('trelawny')
    s().clearCart()
    expect(s().stayArea).toBe('trelawny')
  })

  test("the drawer's total is priced from the area until a pickup is chosen", () => {
    s().setStayArea('montego_bay')
    s().addItem(dunns)
    expect(s().subtotal()).toBe(335)
    useCartStore.setState({ pickupZone: 'ocho_rios' })
    expect(s().subtotal()).toBe(228)
  })

  // A stored area is read back only if the site knows it: tests/unit/cart-stored-shapes.spec.ts.
})

describe('checkout', () => {
  test('with a pickup chosen it shows exactly the zone the server prices from', () => {
    for (const z of [...TOUR_ZONES, null]) {
      for (const stay of [...TOUR_ZONES, null]) {
        expect(shownCheckoutZone(z, 'Some hotel', stay)).toBe(z)
      }
    }
  })

  test('before a pickup it shows where the guest said they are staying', () => {
    expect(shownCheckoutZone(null, '', 'negril')).toBe('negril')
    expect(shownCheckoutZone(null, '', null)).toBeNull()
  })

  test("every hotel an area's list offers is priced from that area by the server's own resolver", () => {
    for (const z of TOUR_ZONES) {
      const list = areaPickups(z)
      expect(list.length).toBeGreaterThan(0)
      for (const name of list) expect(zoneOfPickup(name)).toBe(z)
      expect(new Set(list).size).toBe(list.length)
      expect([...list].sort((a, b) => a.localeCompare(b, 'en'))).toEqual(list)
      expect(list.some((n) => /^other hotel or villa/i.test(n))).toBe(false)
    }
  })

  test('the Falmouth hotels most ride guests stayed at are on the list now', () => {
    const falmouth = areaPickups('trelawny')
    for (const id of ['riu-aquarelle', 'excellence-oyster-bay']) {
      const hotel = DESTINATIONS.find((d) => d.id === id)!
      expect(falmouth).toContain(hotel.name)
      expect(isAreaPickup(hotel.name)).toBe(true)
    }
    expect(areaPickups('montego_bay')).toContain('Sangster International Airport (MBJ)')
  })

  test('one hotel spelled two ways is listed once', () => {
    const mobay = areaPickups('montego_bay')
    expect(mobay.filter((n) => /hyatt ziva rose hall/i.test(n))).toHaveLength(1)
  })
})

describe('/explore, nearest first', () => {
  test('no area: the list as it is', () => {
    expect(orderForArea(singleExperiences, null)).toEqual(singleExperiences)
  })

  test('tours booked online from the area come first, nearest first; the rest after', () => {
    for (const z of TOUR_ZONES) {
      const ordered = orderForArea(singleExperiences, z)
      expect(new Set(ordered)).toEqual(new Set(singleExperiences))
      const sold = ordered.filter((e) => !shownPrice(e, z).notSold)
      expect(ordered.slice(0, sold.length)).toEqual(sold)
      const minutes = sold.map((e) => minutesFromArea(z, e) ?? Infinity)
      expect(minutes).toEqual([...minutes].sort((a, b) => a - b))
    }
  })

  test("from Negril, Rick's Cafe leads; from Ocho Rios, it is last", () => {
    expect(orderForArea(singleExperiences, 'negril')[0].id).toBe(ricks.id)
    const fromOcho = orderForArea(singleExperiences, 'ocho_rios')
    expect(fromOcho[fromOcho.length - 1].id).toBe(ricks.id)
  })
})
