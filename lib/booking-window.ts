/**
 * Minimum lead time: nothing may be booked less than 12 hours before it runs.
 *
 * Pure functions, no I/O, so the boundaries are unit-testable and the client
 * date pickers and the checkout routes agree on one rule. The server is
 * authoritative, exactly as with pricing.
 *
 * The two products need different maths because they store different things:
 *
 *   • Transfers carry a real pickup timestamp (the flight arrival), so the
 *     12 hours is measured exactly.
 *
 *   • Experiences store a DATE ONLY, with no start time anywhere in the model
 *     (`duration` is prose like "Full day"). We therefore assume the earliest
 *     possible start, midnight Jamaica time, and require 12 hours before THAT.
 *     Assuming a later start would let a 9am tour be booked with 10 hours'
 *     notice, which is the thing this is meant to prevent. The practical
 *     effect is that a tour can be booked until noon the day before.
 */

/**
 * Hours of notice required before an experience or a pickup. 12 since Oct 17
 * 2026 (owner, for tours and rides alike): a guest landing the next morning
 * asked the evening before, and the old 24 shut them out.
 */
export const MIN_LEAD_TIME_HOURS = 12

const MS_PER_HOUR = 3_600_000

/**
 * Jamaica is UTC-5 year round and does not observe daylight saving, so a
 * fixed offset is correct here rather than a timezone database lookup.
 */
const JAMAICA_UTC_OFFSET_HOURS = -5

/** Milliseconds at the start of a YYYY-MM-DD day, in Jamaica local time. */
function startOfDayJamaicaMs(date: string): number | null {
  const day = (date ?? '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const utcMidnight = Date.parse(`${day}T00:00:00Z`)
  if (Number.isNaN(utcMidnight)) return null
  // Jamaica midnight happens 5 hours AFTER UTC midnight.
  return utcMidnight - JAMAICA_UTC_OFFSET_HOURS * MS_PER_HOUR
}

/**
 * The shortest gap we suggest between the hotel pickup and the flight home:
 * up to an hour's drive plus AIRPORT_TIME_MIN at the airport. It is the whole
 * rule for hotels within an hour of MBJ. Farther hotels get more
 * (pickupLeadForDrive), and their zone decides how much
 * (lib/airport-transfers zonePickupLeadMin). (Moved from lib/dispatch, which
 * is server-only and cannot be imported by browser code.)
 */
export const MIN_PICKUP_LEAD_MIN = 210

/**
 * Time at the airport before an international flight home: check-in, bags and
 * security at MBJ. The 3½ hours above always assumed it.
 */
export const AIRPORT_TIME_MIN = 150

/**
 * Minutes before the flight home to suggest the hotel pickup for a drive of
 * `driveMin` to MBJ: the drive plus AIRPORT_TIME_MIN, never less than
 * MIN_PICKUP_LEAD_MIN.
 *
 * On Nov 29 2026 the owner was asked whether the suggested pickup should
 * allow for the real drive. Ocho Rios is about 1 hr 50 min from MBJ, so a
 * pickup 3½ hours before the flight left those guests under 2 hours at the
 * airport. The owner's answer: "Allow for the drive".
 *
 * An unknown drive gets MIN_PICKUP_LEAD_MIN.
 */
export function pickupLeadForDrive(driveMin: number | null | undefined): number {
  if (typeof driveMin !== 'number' || !Number.isFinite(driveMin) || driveMin < 0) return MIN_PICKUP_LEAD_MIN
  return Math.max(MIN_PICKUP_LEAD_MIN, Math.round(driveMin) + AIRPORT_TIME_MIN)
}

/** A pickup lead for a guest: "3½ hours", "4 hours", "4½ hours", or "3 hours 45 minutes". */
export function leadHoursText(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (m === 0) return `${h} ${h === 1 ? 'hour' : 'hours'}`
  if (m === 30) return `${h}½ hours`
  return `${h} ${h === 1 ? 'hour' : 'hours'} ${m} minutes`
}

/** A pickup lead in plain words for an AI agent: "3 hours 30 minutes", "4 hours". */
export function leadWords(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h} ${h === 1 ? 'hour' : 'hours'}${m ? ` ${m} minutes` : ''}`
}

/** The cutoff instant: nothing starting before this may be booked. */
export function leadTimeCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() + MIN_LEAD_TIME_HOURS * MS_PER_HOUR)
}

/**
 * Can an experience on this date still be booked?
 *
 * Unparseable dates return false: a date we cannot read is one we cannot
 * confirm is far enough out, and this should fail closed.
 */
export function isExperienceDateBookable(date: string, now: Date = new Date()): boolean {
  const startMs = startOfDayJamaicaMs(date)
  if (startMs == null) return false
  return startMs >= leadTimeCutoff(now).getTime()
}

/**
 * Earliest experience date a traveler may pick, as YYYY-MM-DD.
 *
 * Drives the `min` attribute on the date pickers so an unbookable date cannot
 * be chosen in the first place. Walks forward from today rather than doing
 * offset arithmetic, so it can never disagree with isExperienceDateBookable.
 */
export function earliestBookableExperienceDate(now: Date = new Date()): string {
  const cursor = new Date(now.getTime())
  for (let i = 0; i < 5; i++) {
    const day = new Date(cursor.getTime() + i * 24 * MS_PER_HOUR).toISOString().slice(0, 10)
    if (isExperienceDateBookable(day, now)) return day
  }
  // Unreachable in practice; keeps the return type honest.
  return new Date(now.getTime() + 2 * 24 * MS_PER_HOUR).toISOString().slice(0, 10)
}

/**
 * Can a transfer with this pickup timestamp still be booked?
 *
 * `pickup` is an ISO datetime (the flight arrival, or the departure pickup).
 * Exact, because transfers actually store the time.
 *
 * CONVENTION: leg timestamps are stored as Jamaica WALL-CLOCK with a Z
 * suffix (see lib/dispatch.ts). Date.parse alone therefore lands 5 hours
 * EARLY — Jamaica 15:40 parses as 15:40 UTC, which is 10:40 in Jamaica —
 * and the "24-hour" cutoff silently behaved as a 29-hour one, refusing
 * legitimate last-minute bookings that the client's picker had accepted.
 * Shift by the fixed offset (no DST in Jamaica) to get the real instant,
 * exactly as legInstantMs does in lib/dispatch.
 */
export function isPickupBookable(pickup: string, now: Date = new Date()): boolean {
  const wallClockMs = Date.parse(pickup)
  if (Number.isNaN(wallClockMs)) return false
  const instantMs = wallClockMs - JAMAICA_UTC_OFFSET_HOURS * MS_PER_HOUR
  return instantMs >= leadTimeCutoff(now).getTime()
}

/**
 * Check every leg of a transfer booking. The earliest leg governs: a return
 * trip booked 30 hours before the OUTBOUND pickup is fine, one booked 3 hours
 * before it is not, regardless of when the return leg falls.
 */
export function areTransferLegsBookable(
  legs: { arrivalAt?: string | null; departureAt?: string | null },
  now: Date = new Date(),
): boolean {
  const stamps = [legs.arrivalAt, legs.departureAt].filter(
    (s): s is string => typeof s === 'string' && s.length > 0,
  )
  if (stamps.length === 0) return true // nothing scheduled to validate
  return stamps.every((s) => isPickupBookable(s, now))
}

/** Customer-facing message when something is inside the window. */
export const LEAD_TIME_MESSAGE =
  `Bookings close ${MIN_LEAD_TIME_HOURS} hours before. Please choose a later date or contact us to arrange it.`

/**
 * When the earliest part of a booking is due to start.
 *
 * Used by the refund rules to tell whether a booking has already been
 * delivered. Mixed shapes on purpose: tour items carry a date only (so the
 * same assumed-midnight convention as above applies), transfer legs carry
 * real timestamps.
 *
 * Returns null when nothing on the booking has a usable time, which callers
 * must treat as "unknown", not as "already started".
 */
export function earliestServiceStart(
  items: Array<{
    date?: string | null
    arrival_at?: string | null
    departure_at?: string | null
  }>,
): Date | null {
  const candidates: number[] = []
  for (const item of items ?? []) {
    // A leg time is the precise moment this item begins, so when one exists it
    // REPLACES the date rather than competing with it. Both used to be pushed
    // as candidates and the minimum won, which meant a transfer's service was
    // deemed to start at midnight Jamaica on the travel day. A guest flying in
    // at 9 PM was therefore refused a refund from midnight that morning, 21
    // hours before a car was due, while the terms they agreed to say a booking
    // is delivered only "once an experience or pickup has begun".
    const legs: number[] = []
    for (const stamp of [item.arrival_at, item.departure_at]) {
      if (!stamp) continue
      const wallClockMs = Date.parse(stamp)
      if (Number.isNaN(wallClockMs)) continue
      // Leg times are the guest's Jamaica wall-clock carrying a Z, the same
      // convention lib/dispatch.ts reads them back under. Parsed raw they land
      // five hours early, so the gate closed five hours before the pickup even
      // once the midnight problem above is set aside.
      legs.push(wallClockMs - JAMAICA_UTC_OFFSET_HOURS * MS_PER_HOUR)
    }

    if (legs.length > 0) {
      candidates.push(Math.min(...legs))
      continue
    }

    // Tours carry a date and nothing finer. Midnight Jamaica stays the
    // convention for them: bookings.pickup_time exists now, but feeding it in
    // here would move a refund boundary on the strength of a field the guest
    // filled in for dispatch, so it is deliberately not read.
    const start = startOfDayJamaicaMs(item.date ?? '')
    if (start != null) candidates.push(start)
  }
  if (candidates.length === 0) return null
  return new Date(Math.min(...candidates))
}
