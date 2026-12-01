/**
 * The tour checkout's pickup list for the area the guest said they are
 * staying in (lib/stay-area), A to Z: the tour list's own places there (the
 * airport and a cruise port included) and every hotel on the ride rate card
 * in that area that the tour list does not already name. Before this, a
 * guest at Riu Aquarelle or Excellence Oyster Bay (where 6 of the 18 paid
 * ride guests stayed) found no hotel of theirs in a list of 26 and had to
 * type it under "Other hotel or villa".
 *
 * Every name here resolves to this area through zoneOfPickup, as the
 * checkout server resolves it, so the price a guest is shown for the place
 * they pick is the price they are charged (tests/unit/stay-area.spec.ts).
 */
import { DESTINATIONS } from './airport-transfers'
import { PICKUP_PLACES } from '@/components/checkout/one-page/pickup-places'
import { zoneOfDestination, zoneOfPickup } from './tour-zone-of'
import type { TourZone } from './tour-zones'

/** A name as two lists may spell the same hotel: no case, no ", Town" after it, no "the". */
function sameHotel(name: string): string {
  return name
    .normalize('NFC')
    .toLowerCase()
    .replace(/,.*$/, '')
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function areaPickups(zone: TourZone): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const add = (name: string) => {
    const key = sameHotel(name)
    if (!key || seen.has(key)) return
    seen.add(key)
    out.push(name)
  }
  // The tour list first, so its spelling (and its address hint) wins a tie.
  for (const p of PICKUP_PLACES) if (p.zone === zone && zoneOfPickup(p.name) === zone) add(p.name)
  for (const d of DESTINATIONS) {
    if (d.id.endsWith('-other')) continue
    if (zoneOfDestination(d) !== zone || zoneOfPickup(d.name) !== zone) continue
    add(d.name)
  }
  return out.sort((a, b) => a.localeCompare(b, 'en'))
}

/** Whether a pickup is one of the names some area's list offers (so checkout shows it as chosen, not as a typed place). */
export function isAreaPickup(name: string | null | undefined): boolean {
  if (!name) return false
  const zone = zoneOfPickup(name)
  return !!zone && areaPickups(zone).includes(name)
}
