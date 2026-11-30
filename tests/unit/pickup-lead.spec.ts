import { describe, test, expect } from 'vitest'
import {
  AIRPORT_TIME_MIN, MIN_PICKUP_LEAD_MIN, leadHoursText, leadWords, pickupLeadForDrive,
} from '../../lib/booking-window'
import { DESTINATIONS, ZONES, pickupLeadMinFor, zonePickupLeadMin, type TransferZone } from '../../lib/airport-transfers'
import { TRANSFER_FAQS } from '../../lib/airport-transfers-content'
import { PICKUP_RULE } from '../../lib/webmcp-tools'
import { minutesBetween, placePoint } from '../../lib/drive-times'

/**
 * The suggested hotel pickup for the flight home allows for the drive. Owner,
 * Nov 29 2026, asked whether it should ("Ocho Rios is about 1 hr 50 min from
 * MBJ, so those guests reach the airport with under 2 hours to spare"):
 * "Allow for the drive". The rule is 3½ hours, or the zone's drive plus 2½
 * hours when that is longer.
 */
describe('pickupLeadForDrive: the drive plus 2½ hours, never under 3½', () => {
  test('3½ hours for an hour or less of driving, more beyond it', () => {
    expect(MIN_PICKUP_LEAD_MIN).toBe(210)
    expect(AIRPORT_TIME_MIN).toBe(150)
    expect(pickupLeadForDrive(0)).toBe(210)
    expect(pickupLeadForDrive(60)).toBe(210)
    expect(pickupLeadForDrive(61)).toBe(211)
    expect(pickupLeadForDrive(90)).toBe(240)
    expect(pickupLeadForDrive(120)).toBe(270)
  })
  test('an unknown or nonsense drive gets 3½ hours', () => {
    for (const v of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY, -5]) expect(pickupLeadForDrive(v as number)).toBe(210)
  })
})

describe('zonePickupLeadMin: by the drive the rate card shows guests', () => {
  test('each zone\'s driveMaxMin is the top of its published range', () => {
    for (const z of Object.keys(ZONES) as TransferZone[]) {
      const numbers = (ZONES[z].duration.match(/\d+/g) ?? []).map(Number)
      expect(ZONES[z].driveMaxMin, z).toBe(Math.max(...numbers))
    }
  })
  test('A, B and C keep 3½ hours; Negril & Runaway Bay 4; Ocho Rios & South Coast 4½', () => {
    expect(zonePickupLeadMin('A')).toBe(210)
    expect(zonePickupLeadMin('B')).toBe(210)
    expect(zonePickupLeadMin('C')).toBe(210)
    expect(zonePickupLeadMin('D')).toBe(240)
    expect(zonePickupLeadMin('E')).toBe(270)
  })
  test('anything else is 3½ hours, prototype keys included', () => {
    for (const z of [null, undefined, '', 'F', 'a', 'constructor', '__proto__', 'toString', 5]) expect(zonePickupLeadMin(z)).toBe(210)
  })
  test('every hotel on the rate card takes its zone\'s lead, and an unknown id 3½ hours', () => {
    for (const d of DESTINATIONS) expect(pickupLeadMinFor(d.id), d.id).toBe(zonePickupLeadMin(d.zone))
    expect(pickupLeadMinFor('riu-ocho-rios')).toBe(270)
    expect(pickupLeadMinFor('no-such-hotel')).toBe(210)
    expect(pickupLeadMinFor(undefined)).toBe(210)
  })
  test('the routed drive from each zone\'s main town fits inside its zone\'s figure, give or take a few minutes', () => {
    const mbj = placePoint('Sangster International Airport (MBJ)')
    const towns: [string, TransferZone][] = [
      ['Montego Bay', 'A'], ['Falmouth', 'B'], ['Hanover', 'C'], ['Runaway Bay', 'D'], ['Negril', 'D'], ['Ocho Rios', 'E'],
    ]
    for (const [town, z] of towns) {
      const drive = minutesBetween(placePoint(town), mbj)
      expect(drive, town).not.toBeNull()
      // OSRM times the road with no traffic; Negril's town centre is 91 against the card's 90.
      expect(drive as number, town).toBeLessThanOrEqual(ZONES[z].driveMaxMin + 5)
    }
  })
})

describe('the words', () => {
  test('for guests: 3½ hours, 4 hours, 4½ hours', () => {
    expect(leadHoursText(210)).toBe('3½ hours')
    expect(leadHoursText(240)).toBe('4 hours')
    expect(leadHoursText(270)).toBe('4½ hours')
    expect(leadHoursText(150)).toBe('2½ hours')
    expect(leadHoursText(60)).toBe('1 hour')
    expect(leadHoursText(225)).toBe('3 hours 45 minutes')
  })
  test('for agents: whole words', () => {
    expect(leadWords(210)).toBe('3 hours 30 minutes')
    expect(leadWords(240)).toBe('4 hours')
    expect(leadWords(270)).toBe('4 hours 30 minutes')
  })
  test('the transfers FAQ says the whole rule, read from the zones', () => {
    const faq = TRANSFER_FAQS.find((f) => f.q === 'How do we set the pickup for our flight home?')
    expect(faq?.a).toContain('we suggest a hotel pickup that leaves time for the drive and 2½ hours at the airport: 3½ hours before the flight from most hotels, 4 hours from Negril and Runaway Bay, and 4½ hours from Ocho Rios and the South Coast. You can change it.')
    expect(faq?.a).not.toMatch(/—/)
  })
  test('agents read the same rule', () => {
    expect(PICKUP_RULE).toBe('hotel pickup for the flight home is 3 hours 30 minutes before the flight departs, or 4 hours from Negril & Runaway Bay and 4 hours 30 minutes from Ocho Rios & South Coast')
  })
})
