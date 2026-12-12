/**
 * The Stripe account is shared with MAPL Tours Dominican Republic (Dec 12
 * 2026): every payment this site creates says so, and the label never decides
 * anything.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { PAYMENT_SITE, GIFT_PAYMENT_DESCRIPTION, bookingPaymentDescription } from '../../lib/payment-labels'

const read = (p: string) => readFileSync(p, 'utf8')

describe('payment labels', () => {
  test('the words are for a customer too (a gift buyer sees them on Stripe’s receipt)', () => {
    expect(bookingPaymentDescription('be0c1b10-1111-4222-8333-444455556666')).toBe('MAPL Tours Jamaica MAPL-BE0C1B10')
    expect(GIFT_PAYMENT_DESCRIPTION).toBe('MAPL Tours Jamaica gift card')
    expect(PAYMENT_SITE).toBe('mapltours.com')
  })

  test.each(['app/api/checkout/route.ts', 'app/api/transfers/checkout/route.ts'])('%s labels its payment, on a fresh request key', (route) => {
    const src = read(route)
    expect(src).toContain('description: bookingPaymentDescription(bookingId!),')
    expect(src).toContain('site: PAYMENT_SITE,')
    // Stripe refuses a key reused with other parameters; the description is new.
    expect(src).toMatch(/idempotencyKey: `pi:\$\{bookingId\}:\$\{[^}]+stripe_payment_id \?\? 'v2'\}`/)
  })

  test('the gift card checkout labels its payment', () => {
    const src = read('app/api/gifts/checkout/route.ts')
    expect(src).toContain('description: GIFT_PAYMENT_DESCRIPTION,')
    expect(src).toContain('site: PAYMENT_SITE,')
  })

  test('nothing reads the label back to decide anything', () => {
    for (const f of ['app/api/webhooks/stripe/route.ts', 'lib/dispatch.ts']) {
      expect(read(f), f).not.toMatch(/metadata\??\.site\b|\.description\b.*payment/)
    }
  })
})
