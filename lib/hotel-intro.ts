import { ZONES, getTransferPrice, reopensAhead, type TransferDestination } from './airport-transfers'
import { townOf, townPath } from './transfer-towns'
import type { HotelIntro } from '../components/transfers/HotelIntro'

/** What a hotel page says at its top and under its quote card (components/transfers/HotelIntro), from the rate card. */
export function hotelIntroFor(dest: TransferDestination): HotelIntro {
  const zone = ZONES[dest.zone]
  const town = townOf(dest)
  return {
    name: dest.name,
    parish: dest.parish,
    zoneLine: `Zone ${dest.zone}${zone?.label ? `, ${zone.label}` : ''}`,
    oneWayUsd: getTransferPrice(dest.id, 'one_way') ?? null,
    roundTripUsd: getTransferPrice(dest.id, 'round_trip') ?? null,
    reopens: reopensAhead(dest.reopens) ?? null,
    // The town page that lists this hotel beside its neighbours (lib/transfer-towns); Oracabessa and Port Maria have none.
    town: town ? { name: town.name, href: townPath(town) } : null,
  }
}
