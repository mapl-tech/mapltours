/**
 * Airport transfers, flat-rate zone pricing from Sangster International
 * Airport (MBJ, Montego Bay) to Jamaican hotels and resorts. Prices are per
 * vehicle, covering 1–4 passengers, in USD.
 *
 * Rates match the published private-transfer sheet for the Jamaica market.
 * Kingston (KIN) transfers and Port Antonio destinations are handled via
 * custom quote at MVP, the contact form routes those.
 */

import { pickupLeadForDrive } from './booking-window'

export type TransferAirport = 'MBJ'
export type TransferZone = 'A' | 'B' | 'C' | 'D' | 'E'
export type TransferTripType = 'one_way' | 'round_trip'

export interface ZoneInfo {
  code: TransferZone
  label: string
  /** Travel time window from MBJ */
  duration: string
  /**
   * The longest drive from MBJ that `duration` shows guests, in minutes: the
   * drive the suggested hotel pickup allows for (zonePickupLeadMin).
   * tests/unit/pickup-lead.spec.ts holds it to `duration`.
   */
  driveMaxMin: number
}

// Private airport transfer prices, USD, 1–4 passengers (per vehicle).
//   Zone A, Iberostar Rose Hall, Secrets, Jewel Grande, Hyatt, Hilton, Sandals MB, RIU MB
//   Zone B, Royalton Blue Water (Falmouth), Excellence Oyster Bay
//   Zone C, Grand Palladium (Lucea), Ocean Coral Spring, Round Hill, Tryall
//   Zone D, Negril hotels, Bahia Principe, Jewel Paradise Cove
//   Zone E, Ocho Rios hotels, Sandals South Coast, Treasure Beach, GoldenEye
export const ZONES: Record<TransferZone, ZoneInfo> = {
  A: {
    code: 'A',
    label: 'Montego Bay & Rose Hall',
    duration: 'Under 20 min from MBJ',
    driveMaxMin: 20,
  },
  B: {
    code: 'B',
    label: 'Falmouth',
    duration: '35–45 min from MBJ',
    driveMaxMin: 45,
  },
  C: {
    code: 'C',
    label: 'Trelawny, Hanover & Lucea',
    duration: '40–60 min from MBJ',
    driveMaxMin: 60,
  },
  D: {
    code: 'D',
    label: 'Negril & Runaway Bay',
    duration: '75–90 min from MBJ',
    driveMaxMin: 90,
  },
  E: {
    code: 'E',
    label: 'Ocho Rios & South Coast',
    duration: '90–120 min from MBJ',
    driveMaxMin: 120,
  },
}

/**
 * Minutes before the flight home to suggest the hotel pickup for a ride to a
 * hotel in `zone`. The zone's longest drive (driveMaxMin, the range the rate
 * card shows guests) plus 2½ hours at the airport, and never less than 3½
 * hours (lib/booking-window pickupLeadForDrive). That gives:
 *   - A, B and C: 3½ hours;
 *   - D (Negril & Runaway Bay): 4 hours;
 *   - E (Ocho Rios & South Coast): 4½ hours.
 * An unknown zone gets 3½ hours.
 *
 * Checkout's suggested pickup and the server's record of it read this
 * function, and so do the agent tools, the dispatch and driver-portal
 * warnings, and the fleet manager's change dialog. They always agree.
 */
export function zonePickupLeadMin(zone: unknown): number {
  const info = typeof zone === 'string' && Object.prototype.hasOwnProperty.call(ZONES, zone) ? ZONES[zone as TransferZone] : null
  return pickupLeadForDrive(info ? info.driveMaxMin : null)
}

/** The same lead for a rate-card hotel by id. A place off the card is priced as one, and so takes that hotel's lead. */
export function pickupLeadMinFor(destinationId: unknown): number {
  return zonePickupLeadMin(typeof destinationId === 'string' ? getDestination(destinationId)?.zone : null)
}

export interface TransferDestination {
  id: string
  name: string
  parish: string
  zone: TransferZone
  /**
   * What the Jamaica driver charges MAPL for ONE direction, flat for 1 to 4
   * passengers. Source of truth for the driver payout; the customer price
   * is derived from it. Parties of 5+ switch to a per-person rate (same
   * reading as tours, confirmed by Leshan 2026-08-25): the WHOLE party pays
   * extraPerPerson a head, floored at baseRate so more people never pay
   * less than a smaller party.
   */
  baseRate: number
  /**
   * Per-person rate a party of 5+ pays, per direction, from Collin's rate
   * sheet. Absent means the zone default in ZONE_EXTRA_PER_PERSON.
   */
  extraPerPerson?: number
  /**
   * True when the rate is a conservative estimate rather than a figure the
   * driver quoted. Estimates are set at or above the nearest quoted resort so
   * a booking can never sell below cost, and are listed for confirmation in
   * the admin transfer-rates view.
   */
  estimated?: boolean
  /**
   * Set when the property is not operating yet, e.g. "18 Dec 2026".
   *
   * OPERATOR INFORMATION ONLY — nothing guest-facing reads it. Guests book
   * transfers months ahead and a closed resort is still the right pickup
   * point for the date they are travelling, so the list does not hide or
   * label them.
   *
   * Hurricane Melissa (Cat 5, October 2025) closed roughly half the island's
   * resorts; as of the last check, dozens are still on staged reopening dates
   * through 2026 and into 2027. A transfer sold to a hotel that is shut is a
   * refund and an apology, so the picker prints this beside the name and the
   * quote panel repeats it. Free text rather than a date, because the sources
   * give quarters as often as days ("Q1 2027").
   *
   * Checked against a public reopening tracker on 2026-08-18. Re-check before
   * trusting a date, and delete the field once a property is back.
   */
  reopens?: string
}

const REOPEN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * A hotel's reopening label while that date is still ahead, and null once it
 * has passed (or when there is none).
 *
 * The labels are typed by hand from a tracker and nobody comes back on the
 * day to delete them: in November the hotel pages, the fare tables, llms.txt
 * and the agents' tools were all still saying "reopens 25 Aug 2026". Whether
 * the hotel did reopen that day is not something this file knows, but "it is
 * closed until a date three months ago" is wrong either way, so every reader
 * goes through here and a passed date simply stops being said.
 *
 * Reads the three shapes the labels come in ("25 Aug 2026", "Q1 2027",
 * "2027"), each to the END of what it names, in Jamaica time. A label in any
 * other shape is returned as written.
 */
export function reopensAhead(reopens: string | null | undefined, now: Date = new Date()): string | null {
  if (!reopens) return null
  const label = reopens.trim()
  let end: number | null = null
  const day = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/.exec(label)
  const quarter = /^Q([1-4]) (\d{4})$/.exec(label)
  const year = /^(\d{4})$/.exec(label)
  // 05:00 UTC is midnight in Jamaica, so each of these is the first instant AFTER the period.
  if (day && REOPEN_MONTHS.includes(day[2].toLowerCase())) end = Date.UTC(Number(day[3]), REOPEN_MONTHS.indexOf(day[2].toLowerCase()), Number(day[1]) + 1, 5)
  else if (quarter) end = Date.UTC(Number(quarter[2]), Number(quarter[1]) * 3, 1, 5)
  else if (year) end = Date.UTC(Number(year[1]) + 1, 0, 1, 5)
  return end == null || now.getTime() < end ? label : null
}

/**
 * Hotel and landmark destinations served by flat-rate MBJ transfers.
 * The list is deliberately conservative, anything requiring a custom
 * quote (Port Antonio, Kingston parish, Mandeville) is absent here and
 * must route through /contact.
 */
export const DESTINATIONS: TransferDestination[] = [
  // Zone A, Montego Bay & Rose Hall
  { id: 'iberostar-rose-hall', name: 'Iberostar Waves Rose Hall', parish: 'St. James', zone: 'A', baseRate: 40 },
  { id: 'iberostar-selection-rose-hall', name: 'Iberostar Selection Rose Hall', parish: 'St. James', zone: 'A', baseRate: 40, extraPerPerson: 5 },
  { id: 'secrets-st-james', name: 'Secrets St. James, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, extraPerPerson: 5, reopens: 'Q1 2027' },
  { id: 'secrets-wild-orchid', name: 'Secrets Wild Orchid, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, extraPerPerson: 5, reopens: 'Q1 2027' },
  { id: 'jewel-grande-montego-bay', name: 'Jewel Grande Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true , reopens: '2027' },
  { id: 'hyatt-ziva-rose-hall', name: 'Hyatt Ziva Rose Hall', parish: 'St. James', zone: 'A', baseRate: 30 , reopens: 'Q1 2027' },
  { id: 'hyatt-zilara-rose-hall', name: 'Hyatt Zilara Rose Hall', parish: 'St. James', zone: 'A', baseRate: 30 , reopens: 'Q1 2027' },
  { id: 'hilton-rose-hall', name: 'Dreams Rose Hall (formerly Hilton Rose Hall)', parish: 'St. James', zone: 'A', baseRate: 30 , reopens: '2027' },
  { id: 'sandals-montego-bay', name: 'Sandals Montego Bay', parish: 'St. James', zone: 'A', baseRate: 25 , reopens: '18 Dec 2026' },
  { id: 'sandals-royal-caribbean', name: 'Sandals Caribbean Cay, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 25, estimated: true , reopens: '18 Dec 2026' },
  { id: 'riu-montego-bay', name: 'Riu Montego Bay', parish: 'St. James', zone: 'A', baseRate: 20 },
  { id: 'riu-palace-jamaica', name: 'Riu Palace Jamaica', parish: 'St. James', zone: 'A', baseRate: 20 },
  { id: 'riu-reggae', name: 'Riu Reggae', parish: 'St. James', zone: 'A', baseRate: 20 },
  { id: 'deja-resort', name: 'Deja Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 15, extraPerPerson: 5 },
  { id: 's-hotel-montego-bay', name: 'S Hotel, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 15, extraPerPerson: 5 },
  { id: 'breathless-montego-bay', name: 'Breathless Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, extraPerPerson: 5, reopens: 'Q1 2027' },
  { id: 'iberostar-grand-rose-hall', name: 'JOIA Rose Hall by Iberostar', parish: 'St. James', zone: 'A', baseRate: 40 , reopens: '1 Dec 2026' },
  { id: 'half-moon-resort', name: 'Half Moon, A RockResort', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },

  // Zone B, Falmouth
  { id: 'royalton-blue-water-trelawny', name: 'Royalton Blue Waters (Falmouth)', parish: 'Trelawny', zone: 'B', baseRate: 60 , reopens: '15 Sep 2026' },
  { id: 'excellence-oyster-bay', name: 'Excellence Oyster Bay', parish: 'Trelawny', zone: 'B', baseRate: 60 },
  { id: 'royalton-white-sands', name: 'Royalton Hideaway Blue Waters (Falmouth)', parish: 'Trelawny', zone: 'B', baseRate: 60 , reopens: '15 Sep 2026' },
  { id: 'riu-aquarelle', name: 'Riu Palace Aquarelle (Falmouth)', parish: 'Trelawny', zone: 'B', baseRate: 60 },
  { id: 'falmouth-cruise-port', name: 'Falmouth Cruise Port', parish: 'Trelawny', zone: 'B', baseRate: 60, estimated: true },

  // Zone C, Trelawny / Hanover / Lucea
  { id: 'grand-palladium-lucea', name: 'Grand Palladium Jamaica Resort & Spa, Lucea', parish: 'Hanover', zone: 'C', baseRate: 75, estimated: true },
  { id: 'ocean-coral-spring', name: 'Ocean Coral Spring', parish: 'Trelawny', zone: 'C', baseRate: 70, estimated: true },
  { id: 'round-hill-hotel', name: 'Round Hill Hotel & Villas, Hanover', parish: 'Hanover', zone: 'C', baseRate: 50, estimated: true },
  { id: 'tryall-club', name: 'The Tryall Club, Hanover', parish: 'Hanover', zone: 'C', baseRate: 60, estimated: true },

  // Zone D, Negril & Runaway Bay
  { id: 'sandals-negril', name: 'Sandals Negril Beach Resort', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'riu-negril', name: 'Riu Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90 },
  { id: 'riu-palace-tropical-bay', name: 'Riu Palace Tropical Bay, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90 },
  { id: 'royalton-negril', name: 'Royalton Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true , reopens: '25 Aug 2026' },
  { id: 'azul-beach-negril', name: 'Azul Beach Resort Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'rockhouse-negril', name: 'Rockhouse Hotel, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'the-cliff-negril', name: 'The Cliff Hotel, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  // West End (Negril cliffs). Same drive as the Norman Manley Blvd resorts
  // already listed above, so they carry the same Zone D rate. Added after a
  // contact-form enquiry for Samsara showed an unlisted property is a dead end
  // in the booking flow. Marked estimated: the rate is inferred from the
  // neighbouring cliff hotels, not quoted per-property by the operator.
  { id: 'samsara-cliff-negril', name: 'Samsara Cliff Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'tensing-pen-negril', name: 'Tensing Pen Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'the-caves-negril', name: 'The Caves, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'catcha-falling-star-negril', name: 'Catcha Falling Star, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'xtabi-negril', name: 'Xtabi Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'negril-escape-negril', name: 'Negril Escape Resort & Spa', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'banana-shout-negril', name: 'Banana Shout Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'blue-cave-castle-negril', name: 'Blue Cave Castle, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'westender-inn-negril', name: 'Westender Inn, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'home-sweet-home-negril', name: 'Home Sweet Home Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  // Added Dec 25 2026 on the owner's word ("Can we add the hotel to our
  // locations"), after a guest asked for a ride there that day. Google puts it
  // on West End Road, 58 m from The Spa Retreat, and the place finder already
  // priced it as the Spa Retreat, so listing it by name changes nothing a guest
  // pays or Collin is paid. Estimated, like its cliff neighbours. Not in
  // OpenStreetMap, so it has no point (transfer-points).
  { id: 'ocean-cliff-hotel-negril', name: 'Ocean Cliff Hotel, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'couples-swept-away', name: 'Couples Swept Away, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90 },
  { id: 'couples-negril', name: 'Couples Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90 },
  { id: 'hedonism-ii', name: 'Hedonism II, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, extraPerPerson: 25 },
  // Collin, Dec 23 2026, for both Bahia Principe hotels: "1-4 $90, additional persons $20" (was $80 and $19).
  { id: 'bahia-principe-runaway-bay', name: 'Bahia Principe Explore Jamaica, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, extraPerPerson: 20, reopens: '1 Dec 2026' },
  { id: 'bahia-principe-escape', name: 'Bahia Principe Escape, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, extraPerPerson: 20 },
  // Our estimate, kept at the nearest quote (Bahia Principe) so it never sells below cost: $90 since Dec 23 2026 (was $80).
  { id: 'jewel-paradise-cove', name: 'Royalton CHIC Jamaica Paradise Cove, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true , reopens: '15 Jul 2027' },

  // Zone E, Ocho Rios & South Coast
  { id: 'sandals-ochi', name: 'Sandals Ochi Beach Resort', parish: 'St. Ann', zone: 'E', baseRate: 90, estimated: true },
  { id: 'sandals-dunns-river', name: "Sandals Dunn's River", parish: 'St. Ann', zone: 'E', baseRate: 90 },
  { id: 'moon-palace-ocho-rios', name: 'Moon Palace Jamaica, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 90 },
  { id: 'riu-ocho-rios', name: 'Riu Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 90 },
  { id: 'sandals-royal-plantation', name: 'Sandals Royal Plantation, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 90 },
  { id: 'couples-sans-souci', name: 'Couples Sans Souci, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 100, estimated: true },
  { id: 'couples-tower-isle', name: 'Couples Tower Isle, Ocho Rios', parish: 'St. Mary', zone: 'E', baseRate: 110 },
  { id: 'jamaica-inn-ocho-rios', name: 'Jamaica Inn, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 90, estimated: true },
  { id: 'goldeneye-oracabessa', name: 'GoldenEye, Oracabessa', parish: 'St. Mary', zone: 'E', baseRate: 120, estimated: true },
  { id: 'ocho-rios-cruise-port', name: 'Ocho Rios Cruise Port', parish: 'St. Ann', zone: 'E', baseRate: 90, estimated: true },
  { id: 'sandals-south-coast', name: 'Sandals South Coast (Whitehouse)', parish: 'Westmoreland', zone: 'E', baseRate: 110, estimated: true , reopens: '18 Nov 2026' },
  { id: 'jakes-treasure-beach', name: 'Jakes Hotel, Treasure Beach', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
  // ── Added for the type-ahead search ────────────────────────────────────
  // A guest whose resort was missing from the list had nowhere to go but the
  // contact form, which is a booking lost to a data gap. These fill out the
  // parishes the flat-rate zones already cover.
  //
  // Every one is `estimated`: the driver has not quoted them individually, so
  // each takes the TOP of its zone's quoted band rather than a guess in the
  // middle. That cannot sell below cost — the failure mode that matters — and
  // the admin transfer-rates view lists them for confirmation, at which point
  // a real quote replaces the estimate and usually comes down.

  // Zone A, Montego Bay & Rose Hall
  { id: 'toby-resort', name: "Toby's Resort, Montego Bay", parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'mbj-other', name: 'Other hotel or villa, Montego Bay / Rose Hall', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },

  // Zone B, Falmouth
  { id: 'falmouth-other', name: 'Other hotel or villa, Falmouth', parish: 'Trelawny', zone: 'B', baseRate: 60, estimated: true },

  // Zone C, Trelawny / Hanover / Lucea
  { id: 'ocean-eden-bay', name: 'Ocean Eden Bay, Trelawny', parish: 'Trelawny', zone: 'C', baseRate: 75, estimated: true },
  { id: 'grand-palladium-lady-hamilton', name: 'Grand Palladium Lady Hamilton, Lucea', parish: 'Hanover', zone: 'C', baseRate: 75, estimated: true },
  { id: 'hanover-other', name: 'Other hotel or villa, Hanover / Lucea', parish: 'Hanover', zone: 'C', baseRate: 75, estimated: true },

  // Zone D, Negril
  { id: 'beaches-negril', name: 'Beaches Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'sunset-at-the-palms', name: 'Sunset at the Palms, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'charela-inn', name: 'Charela Inn, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'legends-beach-resort', name: 'Legends Beach Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'negril-other', name: 'Other hotel or villa, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },

  // Zone D, Runaway Bay
  { id: 'fdr-runaway-bay', name: 'Franklyn D. Resort (FDR), Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'runaway-bay-other', name: 'Other hotel or villa, Runaway Bay / Discovery Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },

  // Zone E, Ocho Rios & the north-east
  // Added Dec 3 2026 on the owner's word ("add it to our list"), after the
  // resort asked to send its guests to us. It is 254 m from Riu Ocho Rios
  // (Google Places, Dec 3), and the place finder already priced it as Riu, so
  // it takes Riu's quoted rate rather than the zone's top band: listing it by
  // name changes nothing a guest pays or Collin is paid. Estimated until he
  // confirms it. Not in OpenStreetMap, so it has no point (transfer-points).
  { id: 'serenity-cove-resorts', name: 'Serenity Cove Resorts, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 90, estimated: true },
  { id: 'ocho-rios-other', name: 'Other hotel or villa, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'st-mary-other', name: 'Other hotel or villa, Oracabessa / Port Maria', parish: 'St. Mary', zone: 'E', baseRate: 120, estimated: true },
  { id: 'treasure-beach-other', name: 'Other hotel or villa, Treasure Beach', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
  // Verified open on the reopening tracker (checked 2026-08-18) and absent
  // from the list before now.
  { id: 'princess-grand-jamaica', name: 'Princess Grand Jamaica, Green Island', parish: 'Hanover', zone: 'D', baseRate: 90, estimated: true },
  { id: 'princess-senses-mangrove', name: 'Princess Senses The Mangrove, Green Island', parish: 'Hanover', zone: 'D', baseRate: 90, estimated: true },
  { id: 'grand-lido-negril', name: 'Grand Lido Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true, reopens: '25 Aug 2026' },
  { id: 'royalton-hideaway-negril', name: 'Royalton Hideaway Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true, reopens: '25 Aug 2026' },
  { id: 'sea-garden-montego-bay', name: 'Sea Garden Beach Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true, reopens: '1 Sep 2026' },
  // ── Everything else on the island's north and west coasts ──────────────
  // Comprehensive by intent, not curated: a guest whose hotel is missing has
  // no way to book, and that costs more than a listing nobody picks. Closed
  // and rebuilding properties are included too — people book transfers months
  // ahead of a reopening, and the status is not shown to guests either way.

  // Montego Bay & Rose Hall
  { id: 'catalonia-montego-bay', name: 'Catalonia Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'grand-decameron-montego-beach', name: 'Grand Decameron Montego Beach', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'grand-decameron-cornwall-beach', name: 'Grand Decameron Cornwall Beach', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'oasis-sunset-beach', name: 'Oasis at Sunset Beach, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'zoetry-montego-bay', name: 'Zoëtry Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'unico-jamaica', name: 'Único 20°87° Jamaica, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'moon-palace-grand-montego-bay', name: 'Moon Palace The Grand, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'holiday-inn-montego-bay', name: 'Holiday Inn Resort Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'coyaba-beach-resort', name: 'Coyaba Beach Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'seacastles-resort', name: 'Seacastles Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'doctors-cave-beach-hotel', name: "Doctor's Cave Beach Hotel, Montego Bay", parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'wexford-hotel', name: 'The Wexford Hotel, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'altamont-west', name: 'Altamont West Hotel, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'blue-diamond-rose-hall', name: 'Blue Diamond Luxury Boutique Hotel, Rose Hall', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },

  // Falmouth & Trelawny
  { id: 'melia-braco-village', name: 'Meliá Braco Village, Rio Bueno', parish: 'Trelawny', zone: 'C', baseRate: 75, estimated: true },

  // Negril
  { id: 'grand-pineapple-negril', name: 'Grand Pineapple Beach Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'skylark-negril', name: 'Skylark Negril Beach Resort', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'idle-awhile', name: 'Idle Awhile Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'travellers-beach-resort', name: 'Travellers Beach Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'merrils-beach-resort', name: "Merril's Beach Resort, Negril", parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },

  // Runaway Bay & Ocho Rios
  { id: 'beaches-runaway-bay', name: 'Beaches Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'grand-muthu-club-caribbean', name: 'Grand Muthu Club Caribbean, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'club-ambiance', name: 'Club Ambiance, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'beaches-ocho-rios', name: 'Beaches Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'hermosa-cove', name: 'Hermosa Cove, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'shaw-park-beach-hotel', name: 'Shaw Park Beach Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'hibiscus-lodge', name: 'Hibiscus Lodge Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'sandcastles-ocho-rios', name: 'Sandcastles Resort, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  // ── The rest of the north and west coasts ──────────────────────────────
  // Swept from public accommodation listings for each resort town (Montego
  // Bay, Falmouth, Negril, Runaway Bay, Ocho Rios, Treasure Beach) rather
  // than from memory, so the small hotels, inns and guesthouses are here
  // alongside the all-inclusives — those are exactly the guests who could not
  // find themselves in a list of forty resorts. Single-unit condo and villa
  // rentals were left out: they are addresses, not properties, and the
  // "Other hotel or villa" row in each zone already covers them.

  // St. James · zone A
  { id: 'big-apple-hotel', name: 'Big Apple Hotel, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'caribic-house-hotel', name: 'Caribic House Hotel, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'chelsea-inn', name: 'Chelsea Inn, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'el-greco-resort', name: 'El Greco Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'emerald-view-resort', name: 'Emerald View Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'hotel-gloriana', name: 'Hotel Gloriana, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'hotel-39-jamaica', name: 'Hotel 39 Jamaica, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'mangos-jamaica', name: 'Mangos Jamaica, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'polkerris-bed-breakfast', name: 'Polkerris Bed & Breakfast, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'reggae-hostel-montego-bay', name: 'Reggae Hostel Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'relax-resort', name: 'Relax Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'rose-hall-deluxe-hotel', name: 'Rose Hall deLuxe Hotel', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'sandals-inn', name: 'Sandals Inn, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'sunscape-montego-bay', name: 'Sunscape Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'the-royal-kensington-guest-house', name: 'The Royal Kensington Guest House, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'tropical-court-hotel', name: 'Tropical Court Hotel, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'verney-house-resort', name: 'Verney House Resort, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'villa-donna-inn', name: 'Villa Donna Inn, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'sahara-de-la-mer-inn', name: 'Sahara de la Mer Inn, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'palm-view-guest-house', name: 'Palm View Guest House, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'brandon-hill-guest-house', name: 'Brandon Hill Guest House, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'basileia-palace', name: 'Basileia Palace, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },
  { id: 'donway', name: 'Donway, A Jamaican Style Village, Montego Bay', parish: 'St. James', zone: 'A', baseRate: 40, estimated: true },

  // Trelawny · zone B
  { id: 'the-vista-inn', name: 'The Vista Inn, Falmouth', parish: 'Trelawny', zone: 'B', baseRate: 60, estimated: true },
  { id: 'retreat-guesthouse-luxury-suites', name: 'Retreat Guesthouse Luxury Suites, Falmouth', parish: 'Trelawny', zone: 'B', baseRate: 60, estimated: true },

  // Westmoreland · zone D
  { id: 'bar-b-barn-beach-hotel', name: 'Bar-B-Barn Beach Hotel, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'beachcomber-club-resort', name: 'Beachcomber Club Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'blue-cave-castles', name: 'Blue Cave Castles, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'chippewa-village', name: 'Chippewa Village, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'cocolapalm-seaside-resort', name: 'Cocolapalm Seaside Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'coral-seas-beach-resort', name: 'Coral Seas Beach Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'coral-seas-cliff', name: 'Coral Seas Cliff, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'country-country', name: 'Country Country, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'firefly-beach-cottages', name: 'Firefly Beach Cottages, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'foote-prints-on-the-sands', name: 'Foote Prints on the Sands, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'fun-holiday-beach-resort', name: 'Fun Holiday Beach Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'hidden-paradise-resort', name: 'Hidden Paradise Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'jackie-s-on-the-reef', name: "Jackie's on the Reef, Negril", parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'kuyaba', name: 'Kuyaba, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'mirage-resort', name: 'Mirage Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'negril-beach-club', name: 'Negril Beach Club', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'negril-palms', name: 'Negril Palms', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'negril-tree-house-resort', name: 'Negril Tree House Resort', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'rondel-village', name: 'Rondel Village, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'rooms-on-the-beach-negril', name: 'Rooms on the Beach Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'roots-bamboo-beach-resort', name: 'Roots Bamboo Beach Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'sandy-haven-resort', name: 'Sandy Haven Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'seastar-inn', name: 'Seastar Inn, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'sunrise-club-hotel', name: 'Sunrise Club Hotel, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'tamboo-resort', name: 'Tamboo Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'the-boardwalk-village', name: 'The Boardwalk Village, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'the-spa-retreat-boutique-hotel', name: 'The Spa Retreat Boutique Hotel, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'tingalaya-s-retreat', name: "Tingalaya's Retreat, Negril", parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'whistling-bird-resort', name: 'Whistling Bird Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'white-sands-negril', name: 'White Sands Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'zimbali-culinary-retreat', name: 'Zimbali Culinary Retreat, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'coral-cove-wellness-resort', name: 'Coral Cove Wellness Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'pure-garden-resort', name: 'Pure Garden Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'the-oasis-resort', name: 'The Oasis Resort, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'kaiser-s-hotel', name: "Kaiser's Hotel, Negril", parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },
  { id: 'judy-house-cottages', name: 'Judy House Cottages, Negril', parish: 'Westmoreland', zone: 'D', baseRate: 90, estimated: true },

  // St. Ann · zone D
  { id: 'piper-s-cove-resort', name: "Piper's Cove Resort, Runaway Bay", parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'silver-creek-resort', name: 'Silver Creek Resort, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'sunflower-resort-villas', name: 'Sunflower Resort & Villas, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'little-savoy-guest-house', name: 'Little Savoy Guest House, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },
  { id: 'the-cardiff-hotel-spa', name: 'The Cardiff Hotel & Spa, Runaway Bay', parish: 'St. Ann', zone: 'D', baseRate: 90, estimated: true },

  // St. Ann · zone E
  { id: 'chrisann-s-beach-resort', name: "Chrisann's Beach Resort, Ocho Rios", parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'executive-mamme-bay-hotel', name: 'Executive Mamme Bay Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'fisherman-s-point-resort', name: "Fisherman's Point Resort, Ocho Rios", parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'kaz-kreol-beach-lodge', name: 'Kaz Kreol Beach Lodge, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'little-shaw-park-guest-house', name: 'Little Shaw Park Guest House, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'marine-view-hotel', name: 'Marine View Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'mystic-ridge-resort', name: 'Mystic Ridge Resort, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'pineapple-court-hotel', name: 'Pineapple Court Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'reggae-hostel-ocho-rios', name: 'Reggae Hostel Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'rooms-on-the-beach-ocho-rios', name: 'Rooms on the Beach Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'silver-seas-hotel', name: 'Silver Seas Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'the-village-hotel', name: 'The Village Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'tina-s-guest-house', name: "Tina's Guest House, Ocho Rios", parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'sago-palm-hotel', name: 'Sago Palm Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'sand-and-tan-beach-hotel', name: 'Sand and Tan Beach Hotel, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'the-suites-at-ocho-rios', name: 'The Suites at Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },
  { id: 'pink-rock-inn', name: 'Pink Rock Inn, Ocho Rios', parish: 'St. Ann', zone: 'E', baseRate: 110, estimated: true },

  // St. Elizabeth · zone E
  { id: 'treasure-beach-hotel', name: 'Treasure Beach Hotel', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
  { id: 'katamah-guesthouse', name: 'Katamah Guesthouse, Treasure Beach', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
  { id: 'waikiki-guest-house', name: 'Waikiki Guest House, Treasure Beach', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
  { id: 'beyond-sunset-resort-villas', name: 'Beyond Sunset Resort & Villas, Treasure Beach', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
  { id: 'indigo-beach-resort', name: 'Indigo Beach Resort, Treasure Beach', parish: 'St. Elizabeth', zone: 'E', baseRate: 130, estimated: true },
]

/**
 * The slug the Google Ads campaigns use in a path: `sandals-ochi` is written
 * `Sandals-Ochi` in the ad's final URL. Kept beside the id rather than inlined
 * in the route so the two can never disagree.
 */
export function resortSlug(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('-')
}

/**
 * Resolve a path segment back to a destination, whatever its casing. The ads
 * use title case, the sitemap and internal links use the canonical lower-case
 * id, and both have to land on the same page.
 *
 * No decodeURIComponent here: Next's route matcher has already decoded the
 * segment, and every id is plain [a-z0-9-], so a second decode can only turn
 * a real slug into itself. What it could do was throw: /transfers/%25E0
 * reaches the page as "%E0", and decoding that raised URIError, a 500 in
 * both generateMetadata and the page. Anything that is not an id is simply
 * no match, which the page turns into a 404.
 */
export function destinationFromSlug(slug: string): TransferDestination | undefined {
  const want = slug.toLowerCase()
  return DESTINATIONS.find((d) => d.id.toLowerCase() === want)
}

export function getDestination(id: string): TransferDestination | undefined {
  return DESTINATIONS.find((d) => d.id === id)
}

export function getZoneForDestination(id: string): ZoneInfo | undefined {
  const d = getDestination(id)
  return d ? ZONES[d.zone] : undefined
}

/**
 * MAPL's profit on a ride, as a share of the driver's rate, after card fees
 * and after paying the driver: 15% since Nov 24 2026 (owner, asking whether
 * MAPL made 15% on rides and tours: "reduce both to 15%", and in the question
 * dialog "Exactly 15% on every ride").
 *
 * Paying the driver costs nothing since Nov 23 2026: the payout job pays
 * Collin's own Wise account, balance to balance, with no fee, and every
 * driver's ride is paid to that account (lib/payouts). So a ride carries no
 * payout allowance. If drivers are ever paid by a route that costs money
 * again, the price has to carry that cost again.
 *
 * Until Nov 24 a ride carried a 10% margin plus a payout allowance the size
 * of what Remitly cost (US$2.91 a send plus 2.05%), which by then paid for
 * nothing, so MAPL kept 13.7% to 34.4% of the driver's rate: the most on the
 * short Montego Bay hops, the least on the long trips. An even 15% moved 1,726
 * of the 2,786 fares down (by up to US$5), left 470 and moved 590 up (by up
 * to US$4, long trips such as GoldenEye and Jakes); the owner chose that over
 * keeping every fare at or below its old price.
 * tests/unit/transfer-price-rule.spec.ts holds every hotel, trip and party
 * size to the rule.
 */
export const TRANSFER_MARGIN = 0.15
/**
 * Card processing, built INTO the displayed price so the customer sees a
 * single all-in number and the margin survives intact. Since Nov 18 2026 the
 * Stripe account settles US-dollar charges in US dollars, so nothing is
 * converted: 2.9% + 0.8% (international card) + a fixed fee taken as US$0.30,
 * the same as tours (lib/experiences.ts), until a charge settled in US
 * dollars shows Stripe's real fixed fee.
 *
 * Until Nov 21 2026 this was 5.7% + US$0.22: the same 3.7%, Stripe's 2%
 * conversion to Canadian dollars and C$0.30, verified to the cent against
 * live charges (the last one, Nov 17: C$10.83 processing and C$5.69
 * conversion on a US$199 ride). Owner, Nov 21 2026: remove the 2% conversion
 * from ride prices and keep the profit margin.
 *
 * Confirmed on the first charge settled in US dollars (Nov 23 2026): US$7.52
 * on US$195, exactly 3.7% plus US$0.30.
 */
export const CARD_RATE = 0.037
export const CARD_FIXED = 0.30

/**
 * What the driver is paid for the whole trip: one direction, or both for a
 * round trip. This is the booking's subtotal and the driver's payout.
 */
/** Collin's round-trip discount, confirmed by him on WhatsApp 2026-08-15
 *  ("10% off"): a round trip costs 1.8x his one-way rate, not 2x. Applied at
 *  the COST layer so the customer price, MAPL's 10% margin structure, the
 *  stored subtotal, and the supplier payout all move together: the discount
 *  is his, so his payout carries it too. */
export const ROUND_TRIP_DISCOUNT = 0.10

/** The vehicle seats 7 guests; larger parties need a second vehicle and a
 *  WhatsApp quote, so the site stops here. */
export const MAX_TRANSFER_PASSENGERS = 7

/** Zone defaults for the 5+ per-person rate, from Collin's rate sheet
 *  (2026-08-25): Montego Bay hotels run $7 a head, Falmouth-distance $15,
 *  Negril/Runaway Bay and Ocho Rios $20. Hotels the sheet prices
 *  individually carry their own extraPerPerson. */
const ZONE_EXTRA_PER_PERSON: Record<TransferZone, number> = {
  A: 7,
  B: 15,
  C: 15,
  D: 20,
  E: 20,
}

/** Per-direction driver rate for a party of this size: flat to 4, per-person
 *  (floored at the vehicle rate) from 5 up. */
function legRate(dest: TransferDestination, passengers: number): number {
  const pax = Math.max(1, Math.round(passengers))
  if (pax <= 4) return dest.baseRate
  const extra = dest.extraPerPerson ?? ZONE_EXTRA_PER_PERSON[dest.zone]
  return Math.max(dest.baseRate, extra * pax)
}

export function driverCost(
  destinationId: string,
  tripType: TransferTripType,
  passengers = 1,
): number | null {
  const dest = getDestination(destinationId)
  if (!dest) return null
  const rate = legRate(dest, passengers)
  if (tripType === 'round_trip') {
    return Math.round(rate * 2 * (1 - ROUND_TRIP_DISCOUNT) * 100) / 100
  }
  return rate
}

/**
 * The all-in price the customer pays: driver cost plus MAPL's margin, grossed
 * up so card processing does not eat the margin. Rounded UP to the dollar so a
 * booking can never come in under cost. Paying the driver costs nothing (see
 * TRANSFER_MARGIN), so nothing else is in it.
 */
export function getTransferPrice(
  destinationId: string,
  tripType: TransferTripType,
  passengers = 1,
): number | null {
  const cost = driverCost(destinationId, tripType, passengers)
  if (cost === null) return null
  return Math.ceil((cost * (1 + TRANSFER_MARGIN) + CARD_FIXED) / (1 - CARD_RATE))
}

/** Cheapest and dearest all-in price in a zone. Prices are set per resort, so
 *  a single "from" figure hides real spread (Negril costs more than Runaway
 *  Bay in the same zone); the UI shows the full range instead. */
export function zonePriceRange(
  zone: TransferZone,
  tripType: TransferTripType,
): { min: number; max: number } {
  const prices = DESTINATIONS.filter((d) => d.zone === zone)
    .map((d) => getTransferPrice(d.id, tripType))
    .filter((p): p is number => p !== null)
  return prices.length
    ? { min: Math.min(...prices), max: Math.max(...prices) }
    : { min: 0, max: 0 }
}

/** Cheapest all-in price in a zone, for "from $X" display. */
export function zoneFromPrice(
  zone: TransferZone,
  tripType: TransferTripType,
): number {
  const prices = DESTINATIONS.filter((d) => d.zone === zone)
    .map((d) => getTransferPrice(d.id, tripType))
    .filter((p): p is number => p !== null)
  return prices.length ? Math.min(...prices) : 0
}

/** The cheapest fare on the whole rate card, for "from $X" lines that name no
 *  place (the home hero, the /transfers description, the blog). Read from the
 *  card so it can never be typed and left behind ($22 was, until Nov 21 2026). */
export function cheapestFare(tripType: TransferTripType): number {
  const prices = DESTINATIONS.map((d) => getTransferPrice(d.id, tripType))
    .filter((p): p is number => p !== null && p > 0)
  return prices.length ? Math.min(...prices) : 0
}

/**
 * Cheapest all-in price to a named AREA, for "from $X" display.
 *
 * Zones are the pricing unit, but the hero quotes places travelers actually
 * search for, and the two don't line up: Rose Hall and Montego Bay share
 * zone A, so zoneFromPrice('A') returns a Montego Bay rate that would be
 * wrong under a "to Rose Hall" label. Matching on the destination name keeps
 * the figure honest, and derives it from the rate table rather than pinning
 * the display to one hotel id that may not stay the cheapest.
 *
 * A hotel still closed (reopening later) does not set the figure: from Dec
 * 2026 "From $37 to Rose Hall" named only hotels shut until 2027.
 */
export function areaFromPrice(area: string, tripType: TransferTripType, now: Date = new Date()): number {
  const needle = area.toLowerCase()
  const named = DESTINATIONS.filter((d) => d.name.toLowerCase().includes(needle))
  const open = named.filter((d) => !reopensAhead(d.reopens, now))
  const prices = (open.length ? open : named)
    .map((d) => getTransferPrice(d.id, tripType))
    .filter((p): p is number => p !== null)
  return prices.length ? Math.min(...prices) : 0
}

/** Destinations whose rate is still an estimate, for operator confirmation. */
export function estimatedRateDestinations(): TransferDestination[] {
  return DESTINATIONS.filter((d) => d.estimated)
}

/**
 * Free-text search over the destination list, for the type-ahead on the quote
 * form.
 *
 * Guests type what is on their booking confirmation, which is rarely the
 * name in this table: "riu palace", "sandals ochi", "grand palladium lucea",
 * "rosehall". So the haystack is the name plus the parish plus the zone
 * label, every token of the query has to appear SOMEWHERE in it (order
 * ignored), and punctuation and accents are flattened first — otherwise
 * "melia braco" misses Meliá and "doctors cave" misses Doctor's.
 *
 * Results keep table order, which is zone order: the closest places to the
 * airport first, and each area's "Other hotel or villa" entry last within its
 * own zone, where it reads as the fallback it is.
 */
function flatten(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Same, with the separators closed up: "doctor's cave" -> "doctorscave". */
function squash(text: string): string {
  return flatten(text).replace(/ /g, '')
}

/**
 * Words that say nothing about WHICH place. "the riu hotel" is the Riu;
 * requiring every token to appear made any of these a guaranteed miss.
 */
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'at', 'in', 'of', 'and', 'to', 'my', 'our',
  'hotel', 'hotels', 'resort', 'resorts', 'spa', 'all', 'inclusive', 'jamaica', 'villas',
])

/**
 * A guest who types one of these is not staying at a hotel we list, so the
 * right answer is the area rows: the fare is set by zone and "Other hotel or
 * villa, Negril" prices exactly like the hotel next door.
 */
const LODGING_WORDS = new Set([
  'airbnb', 'bnb', 'vrbo', 'villa', 'apartment', 'apartments', 'apt', 'condo', 'condos',
  'rental', 'rentals', 'house', 'home', 'cottage', 'guesthouse', 'guest', 'private', 'stay',
])

/**
 * Places guests name that are in no hotel's name or parish: beaches,
 * districts, nicknames. Attached to every property in the parish, so "seven
 * mile beach" lists the Negril hotels and "silver sands" the Falmouth ones.
 */
const AREA_WORDS: Record<string, string> = {
  'St. James': 'montego bay mobay ironshore freeport rose hall',
  'Trelawny': 'falmouth silver sands duncans',
  // Green Island is not here: its hotels (the two Princess resorts) are
  // priced as Negril, and so is a villa there (the "Other hotel or villa,
  // Negril" row carries it, NAME_ALIASES). Owner, Nov 28 2026: "Green Island
  // = Negril".
  'Hanover': 'hanover lucea hopewell sandy bay',
  // Nor are Whitehouse, Bluefields, Belmont and the south coast: they lie
  // past Negril, where we price by request (owner, Nov 28 2026), and
  // matching them here offered the Negril villa fare there. Sandals South
  // Coast is still found by its own name.
  'Westmoreland': 'negril seven mile beach 7 mile west end bloody bay long bay',
  // St. Ann spans two zones; see areaWords().
  'St. Ann / Runaway Bay': 'runaway bay discovery bay priory st anns bay',
  'St. Ann / Ocho Rios': 'ocho rios ochi mammee bay tower isle boscobel',
  'St. Mary': 'oracabessa port maria',
  'St. Elizabeth': 'treasure beach south coast black river',
}

function areaWords(d: TransferDestination): string {
  if (d.parish === 'St. Ann') return AREA_WORDS[d.zone === 'D' ? 'St. Ann / Runaway Bay' : 'St. Ann / Ocho Rios']
  return AREA_WORDS[d.parish] ?? ''
}

/** Nicknames nothing else catches. */
const AREA_REWRITES: Array<[RegExp, string]> = [
  [/\bmo ?bay\b/g, 'montego bay'],
]

/**
 * Names a guest may know a place by that the row does not carry: a former
 * brand, a booking-site spelling, the island a resort sits on.
 */
const NAME_ALIASES: Record<string, string> = {
  'sandals-royal-caribbean': 'sandals royal caribbean private island',
  'jewel-paradise-cove': 'jewel paradise cove',
  'royalton-white-sands': 'royalton white sands',
  'hilton-rose-hall': 'hilton',
  'grand-decameron-montego-beach': 'royal decameron',
  'grand-decameron-cornwall-beach': 'royal decameron',
  'iberostar-grand-rose-hall': 'iberostar grand',
  // Its name from 2010 until Sandals reopened it in May 2023, and still the
  // name on Collin's sheet.
  'sandals-dunns-river': "jewel dunn's river",
  'moon-palace-grand-montego-bay': 'moon palace montego bay',
  // A villa at Green Island is priced as Negril, like its hotels (above).
  'negril-other': 'green island',
}

/** Shown before a guest types anything: the places most people are going. */
export const POPULAR_DESTINATION_IDS = [
  'sandals-negril', 'riu-ocho-rios', 'iberostar-rose-hall', 'royalton-blue-water-trelawny',
  'hyatt-ziva-rose-hall', 'excellence-oyster-bay', 'grand-palladium-lucea', 'moon-palace-ocho-rios',
  'sandals-montego-bay', 'riu-montego-bay', 'sandals-ochi', 'beaches-negril',
]

/**
 * Optimal string alignment distance: insert, delete, substitute, or swap two
 * neighbours, each costing one. "Rui" is one swap from "riu"; "sandles" one
 * substitution from "sandals".
 */
function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array<number>(n).fill(0)])
  for (let j = 0; j <= n; j++) d[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[m][n]
}

/** How far off a typed token may be from a word in a name, by length. */
function tolerance(token: string): number {
  if (token.length <= 2) return 0
  if (token.length <= 6) return 1
  return 2
}

/**
 * Town and area words. A query made only of these ("negril", "ocho rios") is
 * browsing a place, so the list keeps table order (nearest the airport first)
 * instead of promoting whichever hotel happens to start with the town's name.
 */
const TOWN_WORDS = new Set([
  'montego', 'bay', 'rose', 'hall', 'falmouth', 'hanover', 'lucea', 'negril', 'runaway', 'discovery',
  'ocho', 'rios', 'oracabessa', 'port', 'maria', 'treasure', 'beach', 'south', 'coast', 'trelawny',
  'st', 'ann', 'james', 'mary', 'elizabeth', 'westmoreland', 'green', 'island',
])

/**
 * Words that can only mean a town or parish, ours or not. When a guest names
 * one, a hotel matched by its name alone (the last pass of the search) must
 * be in that place, so "Holiday Inn Express Kingston" is never offered the
 * Holiday Inn in Montego Bay. Kept apart from TOWN_WORDS, which also holds
 * words hotels use in their names ("beach", "bay", "rose hall").
 */
const PLACE_NAMES = new Set([
  'montego', 'ironshore', 'falmouth', 'trelawny', 'duncans', 'hanover', 'lucea', 'hopewell',
  'negril', 'westmoreland', 'runaway', 'discovery', 'ocho', 'rios', 'oracabessa', 'treasure',
  'whitehouse', 'bluefields', 'belmont', 'savanna', 'kingston', 'portmore', 'mandeville', 'antonio',
])

/** Words in a row's name that join, not name: "JOIA Rose Hall by Iberostar", "Jackie's on the Reef". */
const NAME_JOINERS = new Set(['by', 'on'])

/** A row's own name as words, its bracketed note ("(Falmouth)", "(formerly Hilton Rose Hall)") and filler left out. */
function nameWords(text: string): string[] {
  return flatten(text.replace(/\([^)]*\)/g, ' ')).split(' ').filter((w) => w && !STOP_WORDS.has(w) && !NAME_JOINERS.has(w))
}

/**
 * 3.5 when the name's opening words are exactly what was typed ("s hotel"
 * is S Hotel before it is Sandals), 3 when they merely start with it, else 0.
 */
function prefixScore(name: string, tokens: string[]): number {
  if (tokens.every((t) => TOWN_WORDS.has(t))) return 0
  const words = flatten(name).split(' ')
  if (words.length < tokens.length) return 0
  let exact = true
  for (let i = 0; i < tokens.length; i++) {
    const last = i === tokens.length - 1
    if (words[i] === tokens[i]) continue
    if (last && words[i].startsWith(tokens[i])) { exact = false; continue }
    return 0
  }
  return exact ? 3.5 : 3
}

export function searchDestinations(query: string, limit = 40): TransferDestination[] {
  let text = flatten(query)
  for (const [re, word] of AREA_REWRITES) text = text.replace(re, word)
  const raw = text.split(' ').filter(Boolean)
  const meaningful = raw.filter((t) => !STOP_WORDS.has(t))

  if (raw.length > 0 && meaningful.length > 0 && meaningful.every((t) => LODGING_WORDS.has(t))) {
    return DESTINATIONS.filter((d) => d.id.endsWith('-other')).slice(0, limit)
  }

  if (raw.length === 0) {
    const popular = POPULAR_DESTINATION_IDS.map((id) => DESTINATIONS.find((d) => d.id === id)).filter((d): d is TransferDestination => !!d)
    const seen = new Set(popular.map((d) => d.id))
    const areas = DESTINATIONS.filter((d) => d.id.endsWith('-other'))
    for (const d of areas) seen.add(d.id)
    const rest = DESTINATIONS.filter((d) => !seen.has(d.id))
    return [...popular, ...areas, ...rest].slice(0, limit)
  }

  const haystacks = (d: TransferDestination) => {
    // Two haystacks per field: spaced and squashed. An apostrophe becomes a
    // space when flattened, so a guest typing "doctors cave" would otherwise
    // miss "Doctor's Cave", the spelling nobody reproduces.
    const alias = NAME_ALIASES[d.id] ?? ''
    const own = `${d.name} ${d.parish} ${alias}`
    const area = `${own} ${ZONES[d.zone].label} ${areaWords(d)}`
    return { own, strong: [flatten(own), squash(own)], weak: [flatten(area), squash(area)] }
  }
  // A one-to-three-letter token has to START a word: "rui" is a typo for
  // Riu, not a reason to list every cruise port.
  const has = (h: string, t: string) => (t.length <= 3 ? (' ' + h).includes(' ' + t) : h.includes(t))
  const hits = (hay: string[], tokens: string[]) =>
    tokens.every((t) => hay.some((h) => has(h, t) || has(h, t.replace(/ /g, ''))))

  // Pass 1: every word as typed. Pass 2: without filler ("the riu hotel" is
  // the Riu). Pass 3: typo tolerance, word by word. Later passes only run
  // when the earlier ones found nothing, so "riu" never has "rui"-shaped
  // noise mixed into an exact list.
  const exact = (tokens: string[]) => {
    const out: { d: TransferDestination; score: number }[] = []
    for (const d of DESTINATIONS) {
      const h = haystacks(d)
      if (hits(h.strong, tokens)) out.push({ d, score: Math.max(2, prefixScore(d.name, tokens)) })
      else if (hits(h.weak, tokens)) out.push({ d, score: 1 })
    }
    return out
  }
  const fuzzy = (tokens: string[]) => {
    const out: { d: TransferDestination; score: number }[] = []
    for (const d of DESTINATIONS) {
      const words = flatten(haystacks(d).own).split(' ')
      const near = tokens.every((t) => {
        const tol = tolerance(t)
        return tol > 0 && words.some((w) => Math.abs(w.length - t.length) <= 1 && editDistance(t, w) <= tol)
      })
      if (near) out.push({ d, score: 0.5 })
    }
    return out
  }

  // Pass 4: the row's name inside what was typed. A guest who pastes the
  // name from a booking ("Royalton Negril, An Autograph Collection
  // All-Inclusive Resort") types more than the row carries, and every pass
  // above needs every typed word in the row: on Dec 1 2026 that query found
  // nothing, although Royalton Negril is on the card, and the guest priced
  // her ride through the map instead. Here every word of the row's name or
  // alias (filler aside) has to be among the typed words, except a town
  // word, which the guest may leave out; at least two of them have to be
  // typed, one of them a word of three letters or more that is not a town;
  // and a place the guest named has to be the row's own. Only the best rows
  // are kept: the most of the row's own words typed, then the most town
  // words, then the largest share of its name. So the Hideaway's full name
  // never also offers the Royalton next door, and "Riu Palace Jamaica,
  // Montego Bay" is the Riu Palace, not Riu Montego Bay.
  const contained = () => {
    const typed = new Set(raw)
    const places = raw.filter((t) => PLACE_NAMES.has(t))
    const out: { d: TransferDestination; score: number }[] = []
    for (const d of DESTINATIONS) {
      if (d.id.endsWith('-other')) continue
      if (places.length) {
        const where = new Set(haystacks(d).weak[0].split(' '))
        if (!places.every((p) => where.has(p))) continue
      }
      let score = 0
      for (const text of [d.name, NAME_ALIASES[d.id]]) {
        if (!text) continue
        const words = nameWords(text)
        if (!words.every((w) => typed.has(w) || TOWN_WORDS.has(w))) continue
        const said = words.filter((w) => typed.has(w))
        const own = said.filter((w) => !TOWN_WORDS.has(w))
        if (said.length < 2 || !own.some((w) => w.length > 2)) continue
        score = Math.max(score, own.length * 1000 + (said.length - own.length) * 10 + said.length / words.length)
      }
      if (score > 0) out.push({ d, score })
    }
    const best = Math.max(0, ...out.map((m) => m.score))
    return out.filter((m) => m.score === best)
  }

  let pool = exact(raw)
  if (pool.length === 0 && meaningful.length > 0 && meaningful.length < raw.length) pool = exact(meaningful)
  if (pool.length === 0 && meaningful.length > 0) pool = fuzzy(meaningful)
  if (pool.length === 0 && meaningful.length > 0) pool = contained()

  // Name starts with what was typed first, then name-and-parish matches, then
  // places that only matched through their zone's label: "negril" should list
  // Negril before it lists Runaway Bay, which shares the zone "Negril &
  // Runaway Bay". Inside a band, table order (nearest the airport first) holds.
  const ranked = pool
    .sort((a, b) => b.score - a.score)
    .map((m) => m.d)

  // The "Other hotel or villa" rows are pinned to the end of the RESULT, not
  // just sorted there, because a town like Negril now matches more properties
  // than the list shows: sorting alone pushed the fallback past the cut, and
  // the guest who most needs it, the one whose hotel is not in the table,
  // is exactly the one who would never scroll to it.
  const fallbacks = ranked.filter((d) => d.id.endsWith('-other'))
  const rest = ranked.filter((d) => !d.id.endsWith('-other'))
  return [...rest.slice(0, Math.max(0, limit - fallbacks.length)), ...fallbacks]
}

export function groupDestinationsByZone(): Array<{ zone: ZoneInfo; items: TransferDestination[] }> {
  return (Object.keys(ZONES) as TransferZone[]).map((z) => ({
    zone: ZONES[z],
    items: DESTINATIONS.filter((d) => d.zone === z),
  }))
}

export interface TransferQuote {
  destinationId: string
  destinationName: string
  parish: string
  zone: TransferZone
  zoneLabel: string
  zoneDuration: string
  tripType: TransferTripType
  passengers: number // 1-4
  priceUsd: number
}

export function buildQuote(
  destinationId: string,
  tripType: TransferTripType,
  passengers: number,
): TransferQuote | null {
  const dest = getDestination(destinationId)
  const zone = dest ? ZONES[dest.zone] : null
  if (!dest || !zone) return null
  // All-in price for this specific resort. MUST come from getTransferPrice so
  // the quote the customer sees matches what the server recomputes and charges.
  const clampedPax = Math.max(1, Math.min(MAX_TRANSFER_PASSENGERS, Math.round(passengers)))
  const price = getTransferPrice(destinationId, tripType, clampedPax)
  if (price === null) return null
  return {
    destinationId: dest.id,
    destinationName: dest.name,
    parish: dest.parish,
    zone: dest.zone,
    zoneLabel: zone.label,
    zoneDuration: zone.duration,
    tripType,
    passengers: clampedPax,
    priceUsd: price,
  }
}
