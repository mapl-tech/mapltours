import { ZONES, getTransferPrice, reopensAhead, type TransferDestination } from './airport-transfers'
import type { HotelIntro } from '../components/transfers/HotelIntro'

/** What a hotel page says at its top and under its quote card (components/transfers/HotelIntro), from the rate card. */
export function hotelIntroFor(dest: TransferDestination): HotelIntro {
  const zone = ZONES[dest.zone]
  return {
    name: dest.name,
    parish: dest.parish,
    zoneLine: `Zone ${dest.zone}${zone?.label ? `, ${zone.label}` : ''}`,
    oneWayUsd: getTransferPrice(dest.id, 'one_way') ?? null,
    roundTripUsd: getTransferPrice(dest.id, 'round_trip') ?? null,
    reopens: reopensAhead(dest.reopens) ?? null,
  }
}
