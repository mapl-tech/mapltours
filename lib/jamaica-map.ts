/**
 * A drawn map of Jamaica for the town pages (components/transfers/TownMap): the coast, Sangster airport (MBJ), the
 * seven towns, and the road from the airport to each.
 *
 * Owner, Dec 8 2026: the town pages "look boring long and not award winning and intuitive". A map answers the first
 * thing a traveller wonders, where the town is and how far, in one look, and it is true for every town, where a photo
 * would have been a stock beach for some of them.
 *
 * Every point is a real place's longitude and latitude (the towns are lib/transportation LOCATIONS and the coast is
 * the towns and headlands along it, read off OpenStreetMap), projected equirectangularly with the longitude scaled by
 * the cosine of Jamaica's middle latitude, so the island keeps its shape. It is a schematic at this size (one unit is
 * about 240 m), not a road map: the routes follow the roads the drivers take (the A1 along the north coast, the B6 and
 * A2 to the south coast) through the towns on them. tests/unit/town-map.spec.ts holds every town and waypoint on land.
 */

export type LngLat = readonly [lng: number, lat: number]

/** The coast, clockwise from South Negril Point: north coast west to east, then the south coast east to west. */
export const COAST: LngLat[] = [
  [-78.375, 18.255], // South Negril Point
  [-78.368, 18.300], // West End
  [-78.352, 18.345], // Seven Mile Beach
  [-78.335, 18.372], // Bloody Bay
  [-78.290, 18.395], // Orange Bay
  [-78.240, 18.418], // Green Island
  [-78.170, 18.458], // Lucea
  [-78.090, 18.472], // Hopewell
  [-78.020, 18.470], // Round Hill
  [-77.968, 18.472], // Reading
  [-77.935, 18.462], // Montego Bay (the bay)
  [-77.916, 18.488], // Montego Bay (Gloucester Avenue)
  [-77.928, 18.508], // Sangster airport (the runway's west end)
  [-77.900, 18.522], // Sangster airport (the runway's shore)
  [-77.850, 18.522], // Ironshore
  [-77.800, 18.524], // Rose Hall
  [-77.720, 18.506], // Greenwood
  [-77.656, 18.498], // Falmouth
  [-77.560, 18.484], // Duncans
  [-77.470, 18.474], // Rio Bueno
  [-77.405, 18.470], // Discovery Bay
  [-77.330, 18.463], // Runaway Bay
  [-77.200, 18.442], // St. Ann's Bay
  [-77.108, 18.412], // Ocho Rios
  [-76.955, 18.402], // Oracabessa
  [-76.890, 18.374], // Port Maria
  [-76.770, 18.280], // Annotto Bay
  [-76.655, 18.232], // Buff Bay
  [-76.450, 18.185], // Port Antonio
  [-76.330, 18.110], // Long Bay
  [-76.265, 18.035], // Manchioneal
  [-76.185, 17.935], // Morant Point
  [-76.320, 17.890], // Port Morant
  [-76.410, 17.880], // Morant Bay
  [-76.560, 17.865], // Yallahs
  [-76.700, 17.930], // Bull Bay
  [-76.790, 17.960], // Kingston
  [-76.920, 17.875], // Hellshire
  [-77.060, 17.885], // Old Harbour Bay
  [-77.125, 17.800], // Portland Cottage
  [-77.180, 17.735], // Portland Point
  [-77.250, 17.775], // Portland Ridge
  [-77.330, 17.835], // Milk River
  [-77.560, 17.860], // Alligator Pond
  [-77.680, 17.855], // Lovers' Leap
  [-77.762, 17.875], // Treasure Beach
  [-77.850, 18.020], // Black River
  [-77.960, 18.075], // Whitehouse
  [-78.040, 18.160], // Bluefields
  [-78.130, 18.208], // Savanna-la-Mar
  [-78.250, 18.218], // Little London
  [-78.330, 18.232], // Negril (south shore)
]

/** Sangster International Airport (the same point as /transfers's structured data). */
export const MBJ: LngLat = [-77.9134, 18.5037]

/** Where each town's dot sits: the middle of the hotels it lists, a little inland of the shore. */
export const TOWN_POINTS: Record<string, LngLat> = {
  negril: [-78.342, 18.318],
  lucea: [-78.172, 18.442],
  'montego-bay': [-77.905, 18.470],
  falmouth: [-77.655, 18.486],
  'runaway-bay': [-77.330, 18.450],
  'ocho-rios': [-77.105, 18.400],
  'south-coast': [-77.752, 17.890],
}

/** The road from the airport to each town, through the towns on the way. */
export const ROUTES: Record<string, LngLat[]> = {
  negril: [MBJ, [-77.912, 18.478], [-78.020, 18.458], [-78.172, 18.442], [-78.250, 18.405], [-78.342, 18.318]],
  lucea: [MBJ, [-77.912, 18.478], [-78.020, 18.458], [-78.172, 18.442]],
  'montego-bay': [MBJ, [-77.905, 18.470]],
  falmouth: [MBJ, [-77.800, 18.512], [-77.720, 18.496], [-77.655, 18.486]],
  'runaway-bay': [MBJ, [-77.800, 18.512], [-77.655, 18.486], [-77.470, 18.463], [-77.330, 18.450]],
  'ocho-rios': [MBJ, [-77.800, 18.512], [-77.655, 18.486], [-77.470, 18.463], [-77.330, 18.450], [-77.200, 18.430], [-77.105, 18.400]],
  'south-coast': [MBJ, [-77.912, 18.478], [-77.975, 18.360], [-77.905, 18.215], [-77.850, 18.045], [-77.752, 17.890]],
}

/** The box the map shows, in degrees, and the scale that keeps the island's shape. */
const WEST = -78.42
const EAST = -76.14
const NORTH = 18.68
const SOUTH = 17.66
const COS_LAT = Math.cos((18.15 * Math.PI) / 180)

/** The SVG's viewBox: 1000 wide, the height the island's shape gives. */
export const MAP_W = 1000
export const MAP_H = Math.round(((NORTH - SOUTH) / ((EAST - WEST) * COS_LAT)) * MAP_W)

export function project([lng, lat]: LngLat): [number, number] {
  const x = ((lng - WEST) / (EAST - WEST)) * MAP_W
  const y = ((NORTH - lat) / (NORTH - SOUTH)) * MAP_H
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** A smooth path through points (Catmull-Rom as cubic Béziers), closed for the coast, open for a road. */
export function smoothPath(points: LngLat[], closed: boolean): string {
  const p = points.map(project)
  const n = p.length
  if (n < 2) return ''
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))])
  let d = `M${p[0][0]} ${p[0][1]}`
  const segments = closed ? n : n - 1
  for (let i = 0; i < segments; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${p2[0]} ${p2[1]}`
  }
  return closed ? `${d} Z` : d
}

/** Is a point on the island? (Ray casting against the coast as drawn point to point.) */
export function onLand([lng, lat]: LngLat): boolean {
  let inside = false
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const [xi, yi] = COAST[i]
    const [xj, yj] = COAST[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** A point as a share of the map's width and height, for labels laid over the SVG in HTML. */
export function percentOf(point: LngLat): { left: number; top: number } {
  const [x, y] = project(point)
  return { left: r1((x / MAP_W) * 100), top: r1((y / MAP_H) * 100) }
}
