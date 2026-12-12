import { describe, test, expect } from 'vitest'
import {
  areaFromPrice,
  reopensAhead,
  getTransferPrice,
  getDestination,
  driverCost,
  buildQuote,
  DESTINATIONS,
} from '../../lib/airport-transfers'

/**
 * The hero advertises "from $X to <area>". If that figure is ever higher than
 * the cheapest rate we actually sell, the site is advertising a price it will
 * not honour. These tests hold that line for the three areas on the strip.
 */

const AREAS = ['Rose Hall', 'Negril', 'Ocho Rios'] as const
/** A day the figures below were true; a hotel still closed then does not set a "from" price. */
const NOW = new Date('2026-12-12T17:00:00Z')

describe('advertised "from" prices', () => {
  for (const area of AREAS) {
    test(`${area}: no open destination is cheaper than the advertised figure`, () => {
      const advertised = areaFromPrice(area, 'one_way', NOW)
      const matching = DESTINATIONS.filter((d) =>
        d.name.toLowerCase().includes(area.toLowerCase()) && !reopensAhead(d.reopens, NOW),
      )
      expect(matching.length).toBeGreaterThan(0)
      for (const d of matching) {
        const price = getTransferPrice(d.id, 'one_way')
        expect(price).not.toBeNull()
        expect(advertised).toBeLessThanOrEqual(price as number)
      }
    })

    test(`${area}: the advertised figure is one we actually sell`, () => {
      const advertised = areaFromPrice(area, 'one_way', NOW)
      const sold = DESTINATIONS.filter((d) =>
        d.name.toLowerCase().includes(area.toLowerCase()),
      ).map((d) => getTransferPrice(d.id, 'one_way'))
      expect(sold).toContain(advertised)
    })
  }

  test('the strip shows the current rate card', () => {
    // Documents today's numbers. If the rate table moves, this fails loudly
    // rather than the hero quietly advertising something stale.
    // Moved 2026-08-19 when the Remitly cost stopped being modelled as a flat
    // 5% and became what it is: CAD 3.99 per send plus FX, charged twice on a
    // round trip. Seven of the cheapest points had been selling below fully
    // loaded cost. Moved again 2026-11-21, when Stripe's 2% conversion came
    // out of the card fee (Negril and Ocho Rios $111 to $109; Rose Hall stayed
    // $39 by rounding), and 2026-11-24, when a ride became an even 15% with no
    // payout allowance (Negril and Ocho Rios $108, Rose Hall $37). Dec 12
    // 2026: every $37 Rose Hall hotel is shut until 2027, so $49.
    expect(areaFromPrice('Rose Hall', 'one_way', NOW)).toBe(49)
    expect(areaFromPrice('Negril', 'one_way', NOW)).toBe(108)
    expect(areaFromPrice('Ocho Rios', 'one_way', NOW)).toBe(108)
  })

  test('round-trip is dearer than one-way for every area', () => {
    for (const area of AREAS) {
      expect(areaFromPrice(area, 'round_trip')).toBeGreaterThan(
        areaFromPrice(area, 'one_way'),
      )
    }
  })

  test('an unknown area returns 0 rather than a misleading price', () => {
    expect(areaFromPrice('Atlantis', 'one_way')).toBe(0)
  })

  test('matching is case-insensitive', () => {
    expect(areaFromPrice('negril', 'one_way')).toBe(areaFromPrice('Negril', 'one_way'))
  })
})

/**
 * The Negril West End (cliffs) properties were added after a customer enquiry
 * for Samsara showed an unlisted hotel is a dead end in the booking flow. They
 * are the same drive as the Norman Manley Blvd resorts, so they must price
 * identically — a cheaper entry would silently undercut the advertised "from"
 * figure, and a dearer one would undercharge the driver on the round trip.
 */
describe('Negril West End additions', () => {
  const WEST_END = [
    'samsara-cliff-negril',
    'tensing-pen-negril',
    'the-caves-negril',
    'catcha-falling-star-negril',
    'xtabi-negril',
    'negril-escape-negril',
    'banana-shout-negril',
    'blue-cave-castle-negril',
    'westender-inn-negril',
    'home-sweet-home-negril',
  ]

  test('every West End property exists and is Zone D, Westmoreland', () => {
    for (const id of WEST_END) {
      const dest = getDestination(id)
      expect(dest, `${id} is missing from DESTINATIONS`).toBeTruthy()
      expect(dest!.zone).toBe('D')
      expect(dest!.parish).toBe('Westmoreland')
    }
  })

  test('they price exactly like the cliff hotels already on the strip', () => {
    const reference = getTransferPrice('rockhouse-negril', 'one_way')
    const referenceRt = getTransferPrice('rockhouse-negril', 'round_trip')
    expect(reference).not.toBeNull()
    for (const id of WEST_END) {
      expect(getTransferPrice(id, 'one_way'), id).toBe(reference)
      expect(getTransferPrice(id, 'round_trip'), id).toBe(referenceRt)
    }
  })

  test('Samsara quotes the current rate card', () => {
    // Was $198 round-trip when the enquiry was answered on 2026-08-18, and is
    // $199 since the payout cost stopped being modelled as a flat 5% on
    // 2026-08-19. The enquirer was quoted the older figure, so honour $198 by
    // hand if they book; a dollar is not worth special-casing the rate table
    // for, but it is worth someone knowing about. $195 and $109 since
    // 2026-11-21 (Stripe's 2% conversion out of the card fee), $194 and $108
    // since 2026-11-24 (an even 15%), below both.
    expect(getTransferPrice('samsara-cliff-negril', 'round_trip')).toBe(194)
    expect(getTransferPrice('samsara-cliff-negril', 'one_way')).toBe(108)
  })

  test('a round trip still beats two one-ways', () => {
    for (const id of WEST_END) {
      const ow = getTransferPrice(id, 'one_way') as number
      const rt = getTransferPrice(id, 'round_trip') as number
      expect(rt, id).toBeLessThan(ow * 2)
    }
  })

  test('every destination id in the catalog is unique', () => {
    // A duplicated id would make getDestination return the first match and
    // silently price the wrong property.
    const ids = DESTINATIONS.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

/**
 * The transfers picker offers "I don't see my hotel". That option carries a
 * sentinel value which must never reach a pricing path — the UI holds it in a
 * separate boolean, and these tests pin the layer beneath, so the guarantee
 * survives even if someone later wires the sentinel into destinationId.
 */
describe('unlisted-hotel sentinel cannot produce a price', () => {
  const SENTINEL = '__not-listed__'

  test('it is not a real destination', () => {
    expect(getDestination(SENTINEL)).toBeUndefined()
    expect(DESTINATIONS.some((d) => d.id === SENTINEL)).toBe(false)
  })

  test('it yields no price, one-way or round-trip', () => {
    expect(getTransferPrice(SENTINEL, 'one_way')).toBeNull()
    expect(getTransferPrice(SENTINEL, 'round_trip')).toBeNull()
  })

  test('it yields no quote, so nothing can be added to the cart', () => {
    expect(buildQuote(SENTINEL, 'round_trip', 2)).toBeNull()
    expect(buildQuote(SENTINEL, 'one_way', 1)).toBeNull()
  })

  test('the empty string behaves the same way', () => {
    expect(getTransferPrice('', 'one_way')).toBeNull()
    expect(buildQuote('', 'one_way', 1)).toBeNull()
  })
})

describe('no transfer sells below fully loaded cost', () => {
  // Fully loaded: the driver's rate, the card fee on a US-dollar charge (no
  // 2% conversion since Nov 21 2026) and the cost of paying the driver, which
  // is nothing since Nov 23 2026 (the payout job pays Collin's own Wise
  // account, balance to balance). Until Nov 24 the price also carried a
  // payout allowance the size of Remitly's cost (US$2.91 a send plus 2.05%,
  // measured 2026-08-15), and this test paid every ride that way. Since the
  // allowance came out, a ride paid by HAND through Remitly costs more than
  // its price carries on the cheapest fares (28 of 2,786; at worst US$1.89,
  // a Deja Resort round trip for one), so hand payments are the exception.
  const CARD_RATE = 0.037
  const CARD_FIXED = 0.30

  test('every destination, both directions, nets a positive margin', () => {
    for (const d of DESTINATIONS) {
      for (const tripType of ['one_way', 'round_trip'] as const) {
        const price = getTransferPrice(d.id, tripType)
        const cost = driverCost(d.id, tripType)
        expect(price).not.toBeNull()
        expect(cost).not.toBeNull()
        const card = price! * CARD_RATE + CARD_FIXED
        const net = price! - cost! - card
        expect(net, `${d.id} ${tripType} nets ${net.toFixed(2)}`).toBeGreaterThan(0)
      }
    }
  })

  test('a round trip still beats two one-ways for the guest', () => {
    for (const d of DESTINATIONS) {
      const single = getTransferPrice(d.id, 'one_way')!
      const round = getTransferPrice(d.id, 'round_trip')!
      expect(round, d.id).toBeLessThan(single * 2)
    }
  })
})

/**
 * Parties of 5+ switch the whole party to Collin's per-person rate, floored
 * at the vehicle rate (same reading as tours, confirmed 2026-08-25), and the
 * customer price MUST still carry MAPL's margin and fees on top: these tests
 * pin the driver-rate switch AND that the marked-up price moves with it.
 */
describe('parties of five or more', () => {
  test('whole party switches to the per-person rate', () => {
    // Azul (zone D, base $90, zone default $20 a head): 5 x 20 = 100
    expect(driverCost('azul-beach-negril', 'one_way', 5)).toBe(100)
    expect(driverCost('azul-beach-negril', 'one_way', 7)).toBe(140)
    // Hedonism carries its own sheet rate of $25 a head
    expect(driverCost('hedonism-ii', 'one_way', 5)).toBe(125)
  })

  test('floored at the vehicle rate: more people never pay less', () => {
    // Secrets ($40 vehicle, $5 a head): 5 x 5 = 25 would undercut the van
    expect(driverCost('secrets-st-james', 'one_way', 5)).toBe(40)
    expect(driverCost('secrets-st-james', 'one_way', 7)).toBe(40)
    expect(getTransferPrice('secrets-st-james', 'one_way', 7)).toBe(
      getTransferPrice('secrets-st-james', 'one_way', 4),
    )
  })

  test('markup and fees apply on top of the 5+ driver rate', () => {
    const cost = driverCost('azul-beach-negril', 'one_way', 6) as number
    const price = getTransferPrice('azul-beach-negril', 'one_way', 6) as number
    // Customer price must exceed driver cost plus the 10% margin: the
    // Remitly cover and card gross-up sit on top of that floor.
    expect(price).toBeGreaterThan(cost * 1.1)
    // And it must be the same derivation the 1-4 fare uses: strictly more
    // expensive than the 4-person fare for the same route.
    expect(price).toBeGreaterThan(getTransferPrice('azul-beach-negril', 'one_way', 4) as number)
  })

  test('round-trip pricing scales with the party too', () => {
    const oneWay = getTransferPrice('azul-beach-negril', 'one_way', 6) as number
    const roundTrip = getTransferPrice('azul-beach-negril', 'round_trip', 6) as number
    expect(roundTrip).toBeGreaterThan(oneWay)
    expect(roundTrip).toBeGreaterThan(getTransferPrice('azul-beach-negril', 'round_trip', 4) as number)
  })

  test('1-4 passengers keep the exact legacy fare', () => {
    for (const pax of [1, 2, 3, 4]) {
      expect(getTransferPrice('azul-beach-negril', 'one_way', pax)).toBe(
        getTransferPrice('azul-beach-negril', 'one_way'),
      )
    }
  })

  test('buildQuote clamps to the vehicle and prices the clamped party', () => {
    const q = buildQuote('azul-beach-negril', 'one_way', 9)
    expect(q?.passengers).toBe(7)
    expect(q?.priceUsd).toBe(getTransferPrice('azul-beach-negril', 'one_way', 7))
  })
})
