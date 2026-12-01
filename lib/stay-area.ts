/**
 * Where the guest is staying, for the tours whose price depends on where we
 * pick them up (lib/tour-zones).
 *
 * Owner, Nov 30 2026, after no tour had ever been paid for: "Set it based on
 * location", and "I do not want it to be annoying". The pages showed each
 * tour's cheapest area as its price ("From $228" for Dunn's River, the Ocho
 * Rios price), while 16 of the 18 paid ride guests stayed elsewhere, where
 * the same tour costs a couple $264 to $478, which they found out only at
 * checkout. So the site asks once, at the moment it matters (the first Add
 * to Trip on a tour whose price depends on it), never when a page opens and
 * never with the phone's location prompt, and remembers the answer in the
 * cart (`stayArea`). From then on every page shows that area's own price,
 * and /explore lists the nearest tours first.
 *
 * Display and order only: checkout still prices from the pickup the guest
 * chooses there, and so does the server (lib/tour-zone-of zoneOfPickup).
 */
import { create } from 'zustand'
import { isZonePriced, tourPrice, zoneSells, ZONE_TOWN, type Experience } from './experiences'
import { minutesBetween, placePoint, tourPoint } from './drive-times'
import type { TourZone } from './tour-zones'

/** The town a guest knows each area by: "Montego Bay", "Falmouth". */
export const AREA_TOWN = ZONE_TOWN

/**
 * The headline price a page shows for a tour.
 *  - `exact`: the area is known and sells the tour, so `amount` is that
 *    area's own price (for the party the unit label names) and no "From".
 *  - `notSold`: the area is known and the tour is not booked online from it.
 *  - otherwise the catalogue's figure, as every page printed it before.
 */
export interface ShownPrice {
  amount: number
  exact: boolean
  notSold: boolean
}

export function shownPrice(exp: Pick<Experience, 'price' | 'pricing'>, zone: TourZone | null | undefined): ShownPrice {
  if (!zone || !isZonePriced(exp.pricing)) return { amount: exp.price, exact: false, notSold: false }
  if (!zoneSells(exp.pricing, zone)) return { amount: exp.price, exact: false, notSold: true }
  return { amount: tourPrice(exp.pricing, 1, zone), exact: true, notSold: false }
}

/** Whether to ask where the guest is staying before an add: only when the price depends on it and it is not known. */
export function needsAreaFirst(exp: Pick<Experience, 'pricing'>, zone: TourZone | null | undefined): boolean {
  return isZonePriced(exp.pricing) && !zone
}

/** Whole minutes of driving from the area's town to where the tour happens (lib/drive-times), or null. */
export function minutesFromArea(zone: TourZone, exp: Pick<Experience, 'id' | 'destination'>): number | null {
  return minutesBetween(placePoint(AREA_TOWN[zone]), tourPoint(exp))
}

/**
 * Tours in the order a guest staying in this area wants them: the ones they
 * can book online first, nearest first, then the rest in the same order.
 * Ties and tours with no drive time keep the list's own order. No area: the
 * list as it is.
 */
export function orderForArea<T extends Pick<Experience, 'id' | 'destination' | 'pricing'>>(list: T[], zone: TourZone | null | undefined): T[] {
  if (!zone) return list
  return list
    .map((e, i) => ({ e, i, sold: zoneSells(e.pricing, zone), minutes: minutesFromArea(zone, e) }))
    .sort((a, b) => {
      if (a.sold !== b.sold) return a.sold ? -1 : 1
      if (a.minutes !== b.minutes) {
        if (a.minutes === null) return 1
        if (b.minutes === null) return -1
        return a.minutes - b.minutes
      }
      return a.i - b.i
    })
    .map((x) => x.e)
}

/**
 * The zone the tour checkout SHOWS its prices from. With a pickup chosen it
 * is that pickup's zone, exactly what the checkout server prices from; only
 * while no pickup is chosen is it the area the guest said they are staying
 * in. Nothing is sent to the server without a pickup (the quiet save and Pay
 * both need one), so no request body ever carries a price from `stayArea`.
 */
export function shownCheckoutZone(pickupZone: TourZone | null, pickup: string, stayArea: TourZone | null): TourZone | null {
  return pickup ? pickupZone : (pickupZone ?? stayArea)
}

/** The line under a price that says whose it is: "Staying in Montego Bay", the guest's own answer. */
export function stayingLine(zone: TourZone): string {
  return `Staying in ${AREA_TOWN[zone]}`
}

/** The sentence for a tour not booked online from the guest's area, and what to do instead. */
export function notSoldFromLine(title: string, zone: TourZone): string {
  return `${title} isn't booked online from ${AREA_TOWN[zone]}. Write to contact@mapltours.com and we will send you a price.`
}

/** A mail to ask for a price from an area the tour is not booked online from. */
export function askPriceHref(title: string, zone: TourZone): string {
  const subject = `Price for ${title} from ${AREA_TOWN[zone]}`
  return `mailto:contact@mapltours.com?subject=${encodeURIComponent(subject)}`
}

/**
 * The open "Where are you staying?" sheet (components/AreaSheet), if any:
 * the tour it prices, and what to do once an area is chosen (finish the add
 * the guest tapped). One sheet in the layout serves every surface.
 */
export interface AreaAsk {
  exp: Experience
  then: ((zone: TourZone) => void) | null
  /** Where the sheet was opened from, for the analytics event. */
  from: 'add' | 'change'
}

interface AreaAskStore {
  ask: AreaAsk | null
  open: (ask: AreaAsk) => void
  close: () => void
}

export const useAreaAsk = create<AreaAskStore>()((set) => ({
  ask: null,
  open: (ask) => set({ ask }),
  close: () => set({ ask: null }),
}))
