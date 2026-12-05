/**
 * Help Center FAQ content. Lives in a plain module (no 'use client') so both
 * the client accordion and the server-rendered FAQPage structured data read
 * the same source and can never drift apart.
 */

import { TRANSFER_FAQS } from './airport-transfers-content'
import { experiences } from './experiences'
import { ADMIN_CHARGE_PERCENT } from './refund-pricing'

/**
 * "4", or "3 or 4": the party sizes one price covers on the tours priced for
 * the group, read from the rate cards. The answer typed "usually up to 3 or 4
 * guests" and no card covered three any longer.
 */
const groupLimits = Array.from(new Set(experiences.filter((e) => e.pricing.mode === 'group').map((e) => e.pricing.tierMax))).sort((a, b) => a - b)
export const GROUP_PARTY_LIMITS = groupLimits.length > 1
  ? `${groupLimits.slice(0, -1).join(', ')} or ${groupLimits[groupLimits.length - 1]}`
  : groupLimits.length === 1 ? String(groupLimits[0]) : ''
/** How tours are priced: with no tour priced for the party left, it says only what is still true. */
export const TOUR_PRICING_SENTENCE = GROUP_PARTY_LIMITS
  ? `Some are priced for your whole party, up to ${GROUP_PARTY_LIMITS} guests, with a per-person rate above that; the rest are priced per person.`
  : 'Every tour is priced per person.'

export interface HelpFaq {
  q: string
  a: string
}

export interface HelpCategory {
  id: string
  label: string
  faqs: HelpFaq[]
  /**
   * The page whose FAQPage markup already carries these answers. Google wants
   * a repeated question marked up once, so /help shows them but leaves them
   * out of its own structured data.
   */
  markedUpOn?: string
}

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: 'booking',
    label: 'Booking',
    faqs: [
      {
        q: 'How do I book an experience?',
        a: 'Browse experiences on the homepage or Explore page. Tap "Add to Trip" on any experience, then head to checkout. You\'ll choose your date, your number of guests and where we pick you up, then pay securely through Stripe. You do not need an account.',
      },
      {
        q: 'Can I book for a group?',
        a: `Yes. Every tour is private. ${TOUR_PRICING_SENTENCE} Some are also priced by where we pick you up. Each tour's page says which. Set your guest count at checkout and the price updates. For larger groups, email us and we'll arrange a second vehicle.`,
      },
      {
        q: 'How far in advance should I book?',
        a: 'Bookings close 12 hours before an experience or pickup begins, and experience days are counted from midnight in Jamaica, so a tour can be booked until noon the day before. Book earlier where you can: in peak season our drivers\' days fill up, and the sunset run to Rick\'s Cafe goes first, especially from December to March.',
      },
      {
        q: 'Can I modify my booking after checkout?',
        a: 'Changes run on the same window as cancellations: within 48 hours of booking, and before the experience has started. Contact our support team with the date or guest count you need and we\'ll sort it out with your driver. Once that 48-hour window closes the booking is locked in, the same point at which it stops being refundable.',
      },
    ],
  },
  {
    // The /transfers page's own answers, so the two can never disagree.
    id: 'transfers',
    label: 'Airport Transfers',
    faqs: TRANSFER_FAQS,
    markedUpOn: '/transfers',
  },
  {
    id: 'cancellations',
    label: 'Cancellations & Refunds',
    faqs: [
      {
        q: 'Can I cancel my booking?',
        a: 'Yes, within 48 hours of booking. Request the cancellation from your Profile page, where we quote you the exact refund before you confirm, and our team reviews it. Your booking stays confirmed until we approve the request. Refunds are the amount you paid less an administration charge equivalent to ' + ADMIN_CHARGE_PERCENT + ' of the total amount of fees paid plus taxes (if applicable). After the 48-hour window bookings are non-refundable, a booking whose experience has already started can no longer be refunded, and no-shows are charged in full.',
      },
      {
        q: 'What if MAPL Tours Jamaica has to cancel my booking?',
        a: 'If we have to cancel, you receive a full refund with no administration charge, or you can choose to rebook at no additional cost. We\'ll notify you as soon as we know and help arrange an alternative experience if you prefer.',
      },
      {
        q: 'How long do refunds take to process?',
        a: 'Once your request is approved we send the refund to Stripe straight away, usually within 24 hours of the request. It then typically appears in your account within 5-10 business days, depending on your bank or card issuer.',
      },
    ],
  },
  {
    id: 'experience',
    label: 'Your Experience',
    faqs: [
      {
        q: 'What should I bring?',
        a: 'Each experience has specific recommendations in its description. Generally: comfortable shoes, sunscreen, a water bottle, and a sense of adventure. We confirm your pickup time with you before the day, and anything you\'re unsure about goes to contact@mapltours.com.',
      },
      {
        q: 'Is transportation included?',
        a: 'Always. Every trip comes with private door-to-door transport: we pick you up from your hotel, villa, or the airport, drive you between every stop on your itinerary, and bring you back to the same place. You tell us where at checkout, and the transport is already in the price you see, so there is no rental car, no taxis between stops, and nothing to arrange on the day.',
      },
      {
        q: 'What happens if it rains?',
        a: 'Jamaica gets brief tropical showers, most experiences run rain or shine (it\'s part of the adventure). If severe weather forces a cancellation, we reschedule you at no cost, to another day or another experience of the same value. A full refund is issued only where no reschedule works, for example if you are leaving the island before the next available date.',
      },
      {
        q: 'Are experiences suitable for children?',
        a: 'Many are family-friendly, look for the age recommendations in each experience\'s details. Adventures like cliff diving have minimum age requirements. When in doubt, email contact@mapltours.com with your children\'s ages and we\'ll confirm for you.',
      },
    ],
  },
  {
    id: 'payments',
    label: 'Payments & Pricing',
    faqs: [
      {
        q: 'What currencies and payment methods do you accept?',
        a: 'We accept all major credit and debit cards, Apple Pay, and Google Pay. Prices are in USD and your card is charged in USD. To see approximate amounts in your own currency while you browse, use the currency switcher: in the header on a computer, in the menu on a phone.',
      },
      {
        q: 'Is my payment information secure?',
        a: 'Completely. All payments are processed through Stripe, a PCI Level 1 certified payment processor, the highest security standard in the industry. We never store your card details.',
      },
    ],
  },
  {
    id: 'account',
    label: 'Your Account',
    faqs: [
      {
        q: 'How do I create an account?',
        a: 'You do not need an account to book: checkout only asks for your name, email and phone. An account keeps your trips in one place. Sign up with Google or your email address in under 30 seconds, and bookings made with that email appear in your profile once the address is verified.',
      },
      {
        q: 'Can I update my personal information?',
        a: 'Yes. Head to your Profile page where you can edit your name, email, phone number, and location. Changes save instantly.',
      },
      {
        q: 'How do I delete my account?',
        a: 'Contact contact@mapltours.com with your request. We\'ll process it within 48 hours and delete all your personal data in accordance with our privacy policy.',
      },
    ],
  },
]
