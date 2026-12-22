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

/**
 * What a guest's card statement adds after the Stripe account's own prefix: the shared account's "MAPL TOURS" reads
 * "MAPL TOURS* JAMAICA" on this site's charges, so a guest knows them from a sister site's (owner, Dec 22 2026: "Can
 * you add the the label to the sister sites as well and push?"). Stripe joins the two with "* " and allows 22
 * characters in all, Latin letters, digits and spaces; after "MAPL TOURS" that leaves 10. On every intent this site mints,
 * beside its description.
 */
export const STATEMENT_SUFFIX = 'JAMAICA'

export function bookingPaymentDescription(bookingId: string): string {
  return `MAPL Tours Jamaica ${bookingRef(bookingId)}`
}

export const GIFT_PAYMENT_DESCRIPTION = 'MAPL Tours Jamaica gift card'
