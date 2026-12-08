import { describe, test, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { COAST, MAP_H, MAP_W, MBJ, ROUTES, TOWN_POINTS, onLand, percentOf, project, smoothPath } from '../../lib/jamaica-map'
import { LOCATIONS } from '../../lib/transportation'
import { TRANSFER_TOWNS, townDriveShort } from '../../lib/transfer-towns'
import TownMap, { MAP_NAME } from '../../components/transfers/TownMap'

/**
 * The town pages' map (Dec 8 2026). It is drawn from real coordinates, so these hold it to them: every town, the
 * airport and every point a road passes through is on the island; every road runs from the airport to its own town;
 * the towns sit where lib/transportation (OpenStreetMap) puts them; and the picture is one named image.
 */

const km = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]) => {
  const dx = (a - c) * 111.32 * Math.cos((18.2 * Math.PI) / 180)
  const dy = (b - d) * 110.57
  return Math.hypot(dx, dy)
}

describe('the geometry', () => {
  test('the airport, every town and every point on every road is on land', () => {
    expect(onLand(MBJ)).toBe(true)
    for (const [slug, p] of Object.entries(TOWN_POINTS)) expect(onLand(p), slug).toBe(true)
    for (const [slug, route] of Object.entries(ROUTES)) for (const p of route) expect(onLand(p), `${slug} ${p}`).toBe(true)
    // And the sea is not: a point off each coast.
    for (const p of [[-77.9, 18.6], [-77.5, 17.7], [-78.45, 18.3], [-76.1, 18.0]] as const) expect(onLand(p), String(p)).toBe(false)
  })

  test('every town has a point, a road from the airport to that point, and a name on the map', () => {
    for (const t of TRANSFER_TOWNS) {
      const route = ROUTES[t.slug]
      expect(route, t.slug).toBeDefined()
      expect(route[0]).toEqual(MBJ)
      expect(route.at(-1), t.slug).toEqual(TOWN_POINTS[t.slug])
      expect(MAP_NAME[t.slug], t.slug).toBeTruthy()
    }
    expect(Object.keys(ROUTES).sort()).toEqual(TRANSFER_TOWNS.map((t) => t.slug).sort())
  })

  test('each town sits within a few km of where OpenStreetMap puts it', () => {
    const osm: Record<string, string> = { negril: 'Negril', 'montego-bay': 'Montego Bay', falmouth: 'Falmouth', 'runaway-bay': 'Runaway Bay', 'ocho-rios': 'Ocho Rios', 'south-coast': 'Treasure Beach' }
    for (const [slug, name] of Object.entries(osm)) {
      const loc = LOCATIONS[name]
      expect(loc, name).toBeDefined()
      // Negril's dot sits on Seven Mile Beach, where its hotels are, 5.6 km north of the town's centre point.
      expect(km(TOWN_POINTS[slug], [loc.lng, loc.lat]), slug).toBeLessThan(slug === 'negril' ? 6 : 3)
    }
  })

  test('the projection keeps the island inside the frame and its shape', () => {
    for (const p of COAST) {
      const [x, y] = project(p)
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(MAP_W)
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(MAP_H)
    }
    // Jamaica is about 235 km east to west and 80 km north to south at its widest: the drawing keeps that ratio.
    const xs = COAST.map((p) => project(p)[0]); const ys = COAST.map((p) => project(p)[1])
    const ratio = (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys))
    expect(ratio).toBeGreaterThan(2.4); expect(ratio).toBeLessThan(3.2)
    expect(smoothPath(COAST, true)).toMatch(/^M[\d.]+ [\d.]+( C[\d. ]+)+ Z$/)
    const { left, top } = percentOf(MBJ)
    expect(left).toBeGreaterThan(0); expect(top).toBeGreaterThan(0)
  })
})

describe('the picture', () => {
  test.each(TRANSFER_TOWNS.map((t) => [t.slug]))('%s: one image to a screen reader, named by the route and the drive', (slug) => {
    const town = TRANSFER_TOWNS.find((t) => t.slug === slug)!
    const drive = townDriveShort(town)
    const html = renderToStaticMarkup(<TownMap town={town} drive={drive} />)
    expect(html).toContain(`role="img"`)
    expect(html).toContain(`aria-label="Map of Jamaica: the drive from Montego Bay airport (MBJ) to ${MAP_NAME[slug]}, ${drive}."`)
    // Only the airport and this town are named on it, and the caption says the route and its drive.
    expect(html.match(/class="tm-label/g)).toHaveLength(2)
    expect(html).toContain(`MBJ to ${MAP_NAME[slug]}`)
    expect(html).toContain(drive)
    expect(html).not.toContain('\u2014')
  })
})
