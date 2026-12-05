import { describe, test, expect } from 'vitest'
import { render } from '@react-email/render'
import TransferConfirmed from '../../emails/TransferConfirmed'
import BookingConfirmed from '../../emails/BookingConfirmed'
import AbandonedCart from '../../emails/AbandonedCart'
import { ADMIN_CHARGE_PERCENT } from '../../lib/refund-pricing'

/**
 * The charge, as the emails print it (owner, Dec 5 2026: "10%", from 20%).
 *
 * In these three the sentence wraps across source lines around the number,
 * and JSX drops a space that sits on a line break next to an expression: a
 * guest would have read "10%administration". So each is read back as the
 * guest gets it, plain text, words and spaces included.
 */
const text = async (el: React.ReactElement) => (await render(el, { plainText: true })).replace(/\s+/g, ' ')

describe('the cancellation sentence in the emails', () => {
  test('the published charge is 10%', () => {
    expect(ADMIN_CHARGE_PERCENT).toBe('10%')
  })

  test('the ride confirmation', async () => {
    const t = await text(TransferConfirmed({
      bookingRef: 'MAPL-TEST', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com',
      customerPhone: null, country: 'US', subtotal: null, bookingFee: null,
      totalPaid: 108, currency: 'USD', paidAt: null, specialRequests: null,
      transfers: [{
        destination: 'Riu Negril', zone: 'D', passengers: 2, priceUsd: 108, tripType: 'one_way',
        arrivalFlight: null, arrivalAt: null, departureFlight: 'VS0166', departureAt: '2026-12-20T14:30:00+00:00',
      }],
    } as never))
    expect(t).toContain('Refunds are less an administration charge equivalent to 10% of the total amount of fees paid plus taxes (if applicable). Safe travels.')
    expect(t).not.toContain('20%')
  })

  test('the tour confirmation', async () => {
    const t = await text(BookingConfirmed({
      bookingRef: 'MAPL-TEST0001', firstName: 'Alex', lastName: 'Morgan', email: 'alex.morgan@example.com', phone: null,
      pickup: 'Riu Negril', dropoff: 'Riu Negril', currency: 'USD', totalPaid: 216,
      items: [{ experienceId: 3, title: 'Bamboo rafting', destination: 'Martha Brae', date: '2026-12-20', travelers: 2, pricePerPerson: 108, linePrice: 216 }],
    } as never))
    expect(t).toContain('Refunds are less an administration charge equivalent to 10% of the total amount of fees paid plus taxes (if applicable).')
    expect(t).not.toContain('20%')
  })

  test('the first cart reminder', async () => {
    const t = await text(AbandonedCart({
      firstName: 'Ada', bookingRef: 'MAPL-TEST', currency: 'USD', total: 108,
      ctaUrl: 'https://mapltours.com/transfers/checkout', ctaLabel: 'Finish booking', kind: 'transfer',
      items: [{ title: 'Riu Negril', sub: 'One way', price: 108 }],
    }))
    expect(t).toContain('Flexible cancellation within 48 hours of booking, less a 10% administration charge plus taxes (if applicable).')
    expect(t).not.toContain('20%')
  })
})
