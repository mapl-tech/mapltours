import { COAST, MAP_H, MAP_W, MBJ, ROUTES, TOWN_POINTS, percentOf, project, smoothPath } from '@/lib/jamaica-map'
import { TRANSFER_TOWNS, type TransferTown } from '@/lib/transfer-towns'

/**
 * The town page's map (app/transfers/to/[town]): Jamaica, the airport, every town we drive to as a dot, and the road
 * from MBJ to this one, drawn once as the page opens (still under reduced motion). Under it, one line: the route and
 * its drive. Geometry: lib/jamaica-map. Styles: the .tm block in app/globals.css.
 *
 * It is a picture, so a screen reader hears one image, named by what it shows; the town links further down are the
 * way to the other towns. Only the airport and this town are named on it, in HTML laid over the SVG, so the two names
 * stay sharp and never meet at any width.
 */

/** The short name on the map and in the caption. */
export const MAP_NAME: Record<string, string> = {
  negril: 'Negril',
  lucea: 'Lucea',
  'montego-bay': 'Montego Bay',
  falmouth: 'Falmouth',
  'runaway-bay': 'Runaway Bay',
  'ocho-rios': 'Ocho Rios',
  'south-coast': 'Treasure Beach',
}

/** The town's name sits under its dot, on land. Negril's starts at its dot, which is at the map's west edge; Treasure
 *  Beach's sits east of its dot, clear of the road that comes down from the north, and inside the map. */
const PLACE: Record<string, string> = {
  negril: 'tm-s tm-start',
  'south-coast': 'tm-e',
}

export default function TownMap({ town, drive }: { town: TransferTown; drive: string }) {
  const route = ROUTES[town.slug]
  const here = TOWN_POINTS[town.slug]
  if (!route || !here) return null
  const [hx, hy] = project(here)
  const [ax, ay] = project(MBJ)
  const at = percentOf(here)
  const mbj = percentOf(MBJ)
  const name = MAP_NAME[town.slug]
  const road = smoothPath(route, false)

  return (
    <figure className="tm" role="img" aria-label={`Map of Jamaica: the drive from Montego Bay airport (MBJ) to ${name}, ${drive}.`}>
      <div className="tm-map">
        <svg className="tm-svg" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true" focusable="false">
          <path className="tm-land" d={smoothPath(COAST, true)} />
          {TRANSFER_TOWNS.filter((t) => t.slug !== town.slug).map((t) => {
            const [x, y] = project(TOWN_POINTS[t.slug])
            return <circle key={t.slug} className="tm-dot" cx={x} cy={y} r={7} />
          })}
          <path className="tm-road-under" d={road} />
          <path className="tm-road" d={road} pathLength={1} />
          <circle className="tm-airport" cx={ax} cy={ay} r={12} />
          <circle className="tm-here-halo" cx={hx} cy={hy} r={22} />
          <circle className="tm-here" cx={hx} cy={hy} r={12} />
        </svg>
        <span className="tm-label tm-label--mbj tm-n" style={{ left: `${mbj.left}%`, top: `${mbj.top}%` }} aria-hidden="true">
          <svg className="tm-plane" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
            <path d="M12 2c.8 0 1.4.7 1.4 1.5V9l7.6 4.4v2l-7.6-2.2v4.9l2.2 1.6V21L12 20.2 8.4 21v-1.3l2.2-1.6v-4.9L3 15.4v-2L10.6 9V3.5C10.6 2.7 11.2 2 12 2z" />
          </svg>
          MBJ
        </span>
        <span className={`tm-label tm-label--here ${PLACE[town.slug] ?? 'tm-s'}`} style={{ left: `${at.left}%`, top: `${at.top}%` }} aria-hidden="true">
          {name}
        </span>
      </div>
      <div className="tm-caption" aria-hidden="true">
        <span className="tm-route">MBJ to {name}</span>
        <span className="tm-drive">{drive}</span>
      </div>
    </figure>
  )
}
