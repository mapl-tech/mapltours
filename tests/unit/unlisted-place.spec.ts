import { describe, test, expect } from 'vitest'
import { DESTINATIONS, getDestination, getTransferPrice } from '@/lib/airport-transfers'
import pointsFile from '@/lib/transfer-points.json'
import meta from '@/lib/transfer-points.meta.json'
import {
  PLACE_MAX_DISTANCE_M, PLACE_STALE_MESSAGE, cleanPlaceText, distanceText, isPlaceOnRide, placeLine, pricedAsLine, withoutCountry,
  type PlaceOnRide,
} from '@/lib/unlisted-place'
import {
  JAMAICA_BOX, NOT_A_PRICE_REFERENCE, PLACE_CLAIM_TTL_S, PRICE_REFERENCES, inJamaicaBox, metresBetween, nearestReference,
  placeSecret, placeVerdict, quotePlace, readPlaceClaim, signPlaceClaim, verifyPlaceForRide, type PlaceClaim,
} from '@/lib/unlisted-place-server'

/**
 * A ride to a place that is not on the rate card, priced as the nearest hotel
 * that is (owner, Nov 28 2026: "Nearest hotel via Google"; "Green Island =
 * Negril", the south coast by request). The pure rules, the hotel points they
 * stand on, and the signature the checkout trusts.
 */

const POINTS = pointsFile.points as Record<string, number[]>
const SECRET = 'test-place-secret-0123456789'
const NOW = Date.UTC(2026, 10, 28, 15, 0, 0)
const HOUSE = (text: string) => {
  expect(text).not.toMatch(/[–—]/)
  expect(text).not.toMatch(/MAPL Tours(?! Jamaica)/)
  expect(text).not.toMatch(/collect you/i)
}
const pt = (id: string) => ({ lat: POINTS[id][0], lng: POINTS[id][1] })
/** A point `metres` due north of another (a degree of latitude is 111,195 m on the mean sphere). */
const north = (p: { lat: number; lng: number }, metres: number) => ({ lat: p.lat + metres / 111_194.93, lng: p.lng })
const claimAt = (lat: number, lng: number, over: Partial<PlaceClaim> = {}): PlaceClaim => ({
  v: 1, p: 'ChIJtestPlaceId0001', la: Math.round(lat * 1e5) / 1e5, lo: Math.round(lng * 1e5) / 1e5,
  n: 'Villa Serenity', a: 'West End Road, Negril', x: Math.floor(NOW / 1000) + 3600, ...over,
})

describe('the hotel points (lib/transfer-points.json)', () => {
  const rateCard = DESTINATIONS.filter((d) => !d.id.endsWith('-other')).map((d) => d.id)
  const unplaced = meta.unplaced as Record<string, string>

  test('every hotel on the rate card has a checked point or a written reason, never both, and no area row has one', () => {
    for (const id of rateCard) {
      const placed = id in POINTS
      const reason = unplaced[id]
      expect(placed !== Boolean(reason), id).toBe(true)
      if (reason) expect(reason.length, id).toBeGreaterThan(10)
    }
    for (const id of Object.keys(POINTS)) {
      expect(getDestination(id), id).toBeDefined()
      expect(id.endsWith('-other'), id).toBe(false)
    }
    for (const id of Object.keys(unplaced)) expect(rateCard, id).toContain(id)
  })

  test('every point is a pair of numbers on the island, and says where it came from', () => {
    const sources = meta.points as Record<string, { src: string }>
    for (const [id, p] of Object.entries(POINTS)) {
      expect(p, id).toHaveLength(2)
      expect(inJamaicaBox(p[0], p[1]), id).toBe(true)
      expect(sources[id]?.src, id).toMatch(/^(osm:(node|way|relation)\/\d+|locations:.+)$/)
    }
    expect(meta.credit).toMatch(/OpenStreetMap contributors, ODbL/)
  })

  test('each point sits in its own price zone: no hotel was matched to a namesake in another town', () => {
    // Straight-line km from the airport terminal; generous bands that still
    // tell Montego Bay from Negril from Ocho Rios.
    const MBJ = { lat: 18.4987, lng: -77.9159 }
    const BAND: Record<string, [number, number]> = { A: [0, 25], B: [20, 40], C: [5, 50], D: [35, 70], E: [40, 110] }
    for (const id of Object.keys(POINTS)) {
      const km = metresBetween(MBJ, pt(id)) / 1000
      const [lo, hi] = BAND[getDestination(id)!.zone]
      expect(km >= lo && km <= hi, `${id} at ${km.toFixed(1)} km`).toBe(true)
    }
  })
})

describe('which hotels a place may be priced as', () => {
  test('only hotels with a point, never an area row, never one the owner took out', () => {
    const ids = PRICE_REFERENCES.map((r) => r.id)
    expect(ids.length).toBeGreaterThan(120)
    expect(ids.some((id) => id.endsWith('-other'))).toBe(false)
    expect(ids).not.toContain('sandals-south-coast')
    expect(Object.keys(NOT_A_PRICE_REFERENCE)).toEqual(['sandals-south-coast'])
    for (const id of ids) expect(getTransferPrice(id, 'one_way'), id).not.toBeNull()
  })

  test('a place at a hotel is priced as that hotel, at no distance', () => {
    expect(nearestReference(pt('sandals-negril').lat, pt('sandals-negril').lng)).toEqual({ id: 'sandals-negril', distanceM: 0 })
    expect(placeVerdict(pt('riu-ocho-rios').lat, pt('riu-ocho-rios').lng)).toEqual({ kind: 'priced', hotelId: 'riu-ocho-rios', distanceM: 0 })
  })

  test('two hotels mapped at one spot go to the same answer every time: the dearer fare, then the id', () => {
    const p = pt('royalton-negril')
    expect(POINTS['royalton-hideaway-negril']).toEqual(POINTS['royalton-negril'])
    const a = nearestReference(p.lat, p.lng)!
    const b = nearestReference(p.lat, p.lng)!
    expect(a).toEqual(b)
    expect(a.id).toBe('royalton-hideaway-negril') // same fare; 'royalton-h' sorts before 'royalton-n'
  })

  test('the 3 km line: priced at 2.9 km from the only hotel near, by hand at 3.1 km', () => {
    // The most isolated hotel we price, so nothing else is near either point.
    let best = { id: '', gap: 0 }
    for (const r of PRICE_REFERENCES) {
      const gap = Math.min(...PRICE_REFERENCES.filter((o) => o.id !== r.id).map((o) => metresBetween(r, o)))
      if (gap > best.gap) best = { id: r.id, gap }
    }
    expect(best.gap).toBeGreaterThan(6500)
    const near = north(pt(best.id), 2900)
    const far = north(pt(best.id), 3100)
    expect(placeVerdict(near.lat, near.lng)).toMatchObject({ kind: 'priced', hotelId: best.id })
    expect(placeVerdict(far.lat, far.lng)).toMatchObject({ kind: 'too_far', nearestId: best.id })
    expect(PLACE_MAX_DISTANCE_M).toBe(3000)
  })

  test('Green Island is priced as Negril, through its Princess resorts (owner, Nov 28 2026)', () => {
    const v = placeVerdict(north(pt('princess-grand-jamaica'), 500).lat, pt('princess-grand-jamaica').lng)
    expect(v.kind).toBe('priced')
    const hotel = getDestination((v as { hotelId: string }).hotelId)!
    expect(hotel.zone).toBe('D')
    expect(getTransferPrice(hotel.id, 'one_way', 2)).toBe(getTransferPrice('negril-other', 'one_way', 2))
  })

  test('Kingston and the south coast are priced by hand: Bluefields, Whitehouse beside Sandals South Coast', () => {
    expect(placeVerdict(18.0179, -76.8099).kind).toBe('too_far') // Kingston
    expect(placeVerdict(18.165, -78.035).kind).toBe('too_far') // Bluefields
    const ssc = pt('sandals-south-coast')
    expect(placeVerdict(ssc.lat, ssc.lng).kind).toBe('too_far') // even at its gate
  })
})

describe('the signature', () => {
  test('a signed claim reads back exactly, and only with our key, unexpired and on the island', () => {
    const c = claimAt(18.3, -78.35)
    const token = signPlaceClaim(c, SECRET)
    expect(readPlaceClaim(token, SECRET, NOW)).toEqual(c)
    expect(readPlaceClaim(token, 'another-secret-0123456789', NOW)).toBeNull()
    expect(readPlaceClaim(token, SECRET, (c.x + 1) * 1000)).toBeNull()
    expect(readPlaceClaim(signPlaceClaim({ ...c, x: Math.floor(NOW / 1000) + PLACE_CLAIM_TTL_S + 3600 }, SECRET), SECRET, NOW)).toBeNull()
    expect(readPlaceClaim(signPlaceClaim({ ...c, la: 25.0 }, SECRET), SECRET, NOW)).toBeNull()
    expect(readPlaceClaim(signPlaceClaim({ ...c, p: 'bad id!' }, SECRET), SECRET, NOW)).toBeNull()
    expect(readPlaceClaim(signPlaceClaim({ ...c, n: '', a: ' ' }, SECRET), SECRET, NOW)).toBeNull()
  })

  test('any change to the payload or the mac, or a malformed token, is refused', () => {
    const token = signPlaceClaim(claimAt(18.3, -78.35), SECRET)
    const [payload, mac] = token.split('.')
    const moved = Buffer.from(JSON.stringify({ ...claimAt(18.3, -78.35), la: 18.31 })).toString('base64url')
    expect(readPlaceClaim(`${moved}.${mac}`, SECRET, NOW)).toBeNull()
    expect(readPlaceClaim(`${payload}.${mac.slice(0, -2)}AA`, SECRET, NOW)).toBeNull()
    for (const bad of [undefined, null, 42, '', 'abc', `${payload}.${mac}.x`, `${payload}`, 'a'.repeat(1201), `${payload}!.${mac}`]) {
      expect(readPlaceClaim(bad, SECRET, NOW)).toBeNull()
    }
  })

  test('the key is the cart reminders key (or the mention or trip-tips key), at least 16 characters', () => {
    expect(placeSecret({ CART_REMINDER_SECRET: 'a'.repeat(16) } as unknown as NodeJS.ProcessEnv)).toBe('a'.repeat(16))
    expect(placeSecret({ MENTIONS_SECRET: 'b'.repeat(20) } as unknown as NodeJS.ProcessEnv)).toBe('b'.repeat(20))
    expect(placeSecret({ TRIP_TIPS_SECRET: 'c'.repeat(32) } as unknown as NodeJS.ProcessEnv)).toBe('c'.repeat(32))
    expect(placeSecret({ CART_REMINDER_SECRET: 'short' } as unknown as NodeJS.ProcessEnv)).toBeNull()
    expect(placeSecret({} as unknown as NodeJS.ProcessEnv)).toBeNull()
  })
})

describe('the quote (what /api/places/quote answers)', () => {
  const villa = (lat: number, lng: number) => ({ id: 'ChIJvillaPlaceId001', name: 'Villa Serenity', address: 'West End Road, Negril, Jamaica', lat, lng })

  test('within 3 km: the hotel, the distance, and a token the checkout accepts for that hotel only', () => {
    const at = north(pt('rockhouse-negril'), 400)
    const q = quotePlace(villa(at.lat, at.lng), SECRET, NOW)!
    expect(q.kind).toBe('priced')
    if (q.kind !== 'priced') return
    expect(q.place).toEqual({ id: 'ChIJvillaPlaceId001', name: 'Villa Serenity', address: 'West End Road, Negril', label: 'Villa Serenity, West End Road, Negril' })
    const again = placeVerdict(Math.round(at.lat * 1e5) / 1e5, Math.round(at.lng * 1e5) / 1e5)
    expect(again).toEqual({ kind: 'priced', hotelId: q.hotel.id, distanceM: q.distanceM })
    expect(q.hotel.name).toBe(getDestination(q.hotel.id)!.name)
    const env = { CART_REMINDER_SECRET: SECRET } as unknown as NodeJS.ProcessEnv
    expect(verifyPlaceForRide({ token: q.token }, q.hotel.id, NOW, env)).toEqual({
      ok: true,
      place: { id: 'ChIJvillaPlaceId001', name: 'Villa Serenity', address: 'West End Road, Negril', label: 'Villa Serenity, West End Road, Negril', hotelId: q.hotel.id, distanceM: q.distanceM },
    })
    expect(readPlaceClaim(q.token, SECRET, NOW)!.x).toBe(Math.floor(NOW / 1000) + PLACE_CLAIM_TTL_S)
  })

  // Halfway between two hotels, a metre of rounding decides which is nearer.
  test('a place as far from one hotel as from another is still priced, and checkout agrees', () => {
    const a = pt('white-sands-negril')
    const b = pt('whistling-bird-resort')
    const env = { CART_REMINDER_SECRET: SECRET } as unknown as NodeJS.ProcessEnv
    const unpriced: string[] = []
    for (let dLat = -30; dLat <= 30; dLat++) {
      for (let dLng = -4; dLng <= 4; dLng++) {
        const lat = (a.lat + b.lat) / 2 + dLat * 1.3e-6
        const lng = (a.lng + b.lng) / 2 + dLng * 1.3e-6
        const q = quotePlace(villa(lat, lng), SECRET, NOW)
        if (q?.kind !== 'priced' || !verifyPlaceForRide({ token: q.token }, q.hotel.id, NOW, env).ok) {
          unpriced.push(`${lat},${lng}`)
        }
      }
    }
    expect(unpriced).toEqual([])
  })

  test('further than 3 km: no token, and the nearest hotel named for the sentence', () => {
    const q = quotePlace(villa(18.0179, -76.8099), SECRET, NOW)!
    expect(q.kind).toBe('too_far')
    expect(q).not.toHaveProperty('token')
    if (q.kind === 'too_far') expect(q.nearest!.distanceM).toBeGreaterThan(3000)
  })

  test('off the island, or with nothing to call it: no quote', () => {
    expect(quotePlace(villa(25.03, -77.4), SECRET, NOW)).toBeNull() // Nassau
    expect(quotePlace({ ...villa(18.3, -78.35), name: ' ', address: '' }, SECRET, NOW)).toBeNull()
    expect(quotePlace({ ...villa(18.3, -78.35), id: 'x' }, SECRET, NOW)).toBeNull()
  })
})

describe("the checkout's check", () => {
  const env = { CART_REMINDER_SECRET: SECRET } as unknown as NodeJS.ProcessEnv
  const near = north(pt('rockhouse-negril'), 400)
  const token = signPlaceClaim(claimAt(near.lat, near.lng), SECRET)
  const hotelId = placeVerdict(Math.round(near.lat * 1e5) / 1e5, Math.round(near.lng * 1e5) / 1e5)
  if (hotelId.kind !== 'priced') throw new Error('fixture must be priced')

  test('the right token for the hotel it is priced as passes', () => {
    expect(verifyPlaceForRide({ token }, hotelId.hotelId, NOW, env).ok).toBe(true)
  })

  test('any other hotel, an area row, extra keys, no key, or an expired token: refused with the one sentence', () => {
    const refused = [
      verifyPlaceForRide({ token }, 'sandals-negril' === hotelId.hotelId ? 'riu-negril' : 'sandals-negril', NOW, env),
      verifyPlaceForRide({ token }, 'negril-other', NOW, env),
      verifyPlaceForRide({ token, hotelId: hotelId.hotelId }, hotelId.hotelId, NOW, env),
      verifyPlaceForRide({}, hotelId.hotelId, NOW, env),
      verifyPlaceForRide(token, hotelId.hotelId, NOW, env),
      verifyPlaceForRide([token], hotelId.hotelId, NOW, env),
      verifyPlaceForRide(null, hotelId.hotelId, NOW, env),
      verifyPlaceForRide({ token }, hotelId.hotelId, NOW, {} as unknown as NodeJS.ProcessEnv),
      verifyPlaceForRide({ token }, hotelId.hotelId, NOW + 2 * 3600_000, env),
    ]
    for (const r of refused) expect(r).toEqual({ ok: false, message: PLACE_STALE_MESSAGE })
  })

  test('a signed place that is not within 3 km of any hotel (Kingston) never passes, whatever it names', () => {
    const k = signPlaceClaim(claimAt(18.0179, -76.8099), SECRET)
    for (const d of ['sandals-negril', 'riu-ocho-rios', 'mbj-other']) expect(verifyPlaceForRide({ token: k }, d, NOW, env).ok).toBe(false)
  })
})

describe('the words', () => {
  test('a place is named once, without ", Jamaica"', () => {
    expect(placeLine('Villa Serenity', 'West End Road, Negril, Jamaica')).toBe('Villa Serenity, West End Road, Negril')
    expect(placeLine('12 Main St', '12 Main St, Ocho Rios, Jamaica')).toBe('12 Main St, Ocho Rios')
    expect(placeLine('', 'Norman Manley Blvd, Negril, Jamaica')).toBe('Norman Manley Blvd, Negril')
    expect(placeLine('Villa X', '')).toBe('Villa X')
    expect(withoutCountry('Ocho Rios, Jamaica')).toBe('Ocho Rios')
  })

  test('control characters and line breaks never reach a booking; length is capped', () => {
    expect(cleanPlaceText('Villa\u0000  Serenity\n\t', 100)).toBe('Villa Serenity')
    expect(cleanPlaceText('a'.repeat(150), 100)).toHaveLength(100)
    expect(cleanPlaceText(42, 100)).toBe('')
  })

  test('distances read as a guest says them', () => {
    expect(distanceText(0)).toBe('10 m')
    expect(distanceText(347)).toBe('350 m')
    expect(distanceText(1000)).toBe('1 km')
    expect(distanceText(1234)).toBe('1.2 km')
    expect(distanceText(2960)).toBe('3 km')
  })

  test('the sentences keep the house rules', () => {
    const line = pricedAsLine({ hotelName: 'Sandals Negril Beach Resort', distanceM: 1234 })
    expect(line).toBe('Priced as Sandals Negril Beach Resort, the nearest hotel on our list (1.2 km away).')
    HOUSE(line)
    HOUSE(PLACE_STALE_MESSAGE)
  })
})

describe('a place on a cart line (shape only; the server checks the signature)', () => {
  const ok: PlaceOnRide = {
    id: 'ChIJvillaPlaceId001', name: 'Villa Serenity', address: 'West End Road, Negril', label: 'Villa Serenity, West End Road, Negril',
    hotelId: 'rockhouse-negril', hotelName: 'Rockhouse Hotel, Negril', distanceM: 420, token: 'abc.def',
  }
  test('a well-formed place for this line passes; anything off is not a place', () => {
    expect(isPlaceOnRide(ok, 'rockhouse-negril')).toBe(true)
    expect(isPlaceOnRide(ok, 'sandals-negril')).toBe(false)
    for (const bad of [
      { ...ok, id: 'x' }, { ...ok, label: '' }, { ...ok, distanceM: 3001 }, { ...ok, distanceM: -1 }, { ...ok, distanceM: NaN },
      { ...ok, token: '' }, { ...ok, token: 'a'.repeat(1201) }, { ...ok, name: 'a'.repeat(101) }, null, [], 'place',
    ]) expect(isPlaceOnRide(bad, 'rockhouse-negril')).toBe(false)
  })
  test('the box around Jamaica is the island', () => {
    expect(JAMAICA_BOX.minLat).toBeLessThan(17.7)
    expect(inJamaicaBox(18.4987, -77.9159)).toBe(true)
    expect(inJamaicaBox(25.03, -77.4)).toBe(false)
    expect(inJamaicaBox(NaN, -77)).toBe(false)
  })
})
