import { bookingRef } from './dispatch'

/**
 * How this site's payments name themselves (Dec 12 2026).
 *
 * The Stripe account is shared with MAPL Tours Dominican Republic, so its
 * Dashboard lists both sites' payments side by side and a refund made there by
 * hand has to land on the right one. Every PaymentIntent minted here carries
 * the site in its metadata and a description naming the brand and the booking.
 * Nothing reads them to decide anything: a payment is matched to its booking
 * by the database, as before. A gift card buyer's Stripe receipt shows the
 * description, so it is written for a customer.
 */

/** metadata.site on every PaymentIntent this site mints. */
export const PAYMENT_SITE = 'mapltours.com'

export function bookingPaymentDescription(bookingId: string): string {
  return `MAPL Tours Jamaica ${bookingRef(bookingId)}`
}

export const GIFT_PAYMENT_DESCRIPTION = 'MAPL Tours Jamaica gift card'
