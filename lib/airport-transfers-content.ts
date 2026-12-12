/**
 * Shared FAQ + review copy for the transfers flow. Lives in its own file so
 * the server-side /transfers page can import the FAQ array for FAQPage
 * JSON-LD alongside the client-side TransfersView component that renders it.
 */

import { AIRPORT_TIME_MIN, MIN_LEAD_TIME_HOURS, MIN_PICKUP_LEAD_MIN, leadHoursText } from './booking-window'
import { ZONES, zonePickupLeadMin, type TransferZone } from './airport-transfers'
import { ADMIN_CHARGE_PERCENT } from './refund-pricing'

/**
 * The checkout's suggested hotel pickup before the flight home, in words, read
 * from the zones (lib/airport-transfers zonePickupLeadMin): "3½ hours before
 * the flight from most hotels, 4 hours from Negril and Runaway Bay, and 4½
 * hours from Ocho Rios and the South Coast".
 */
const PICKUP_LEADS = (() => {
  const words = (label: string) => label.replace(/ & /g, ' and ').replace(/\bSouth Coast\b/, 'the South Coast')
  const far = (Object.keys(ZONES) as TransferZone[])
    .map((z) => ({ label: ZONES[z].label, lead: zonePickupLeadMin(z) }))
    .filter((z) => z.lead > MIN_PICKUP_LEAD_MIN)
    .map((z) => `${leadHoursText(z.lead)} from ${words(z.label)}`)
  const most = `${leadHoursText(MIN_PICKUP_LEAD_MIN)} before the flight from most hotels`
  if (!far.length) return `${leadHoursText(MIN_PICKUP_LEAD_MIN)} before the flight`
  return far.length === 1 ? `${most}, and ${far[0]}` : `${most}, ${far.slice(0, -1).join(', ')}, and ${far[far.length - 1]}`
})()

export interface TransferReview {
  quote: string
  name: string
  /** The words of the quote to set heavier, copied from it exactly. */
  emphasis?: string
}

/**
 * What travellers wrote about Collin, who leads our drivers, on Google. The
 * section is headed "Customers highly recommend us." (owner, Dec 12 2026);
 * these were written about his own business, so the line under Book keeps
 * saying who he is, and they come down if he stops leading our rides.
 *
 * The owner copied these from Collin's public Google listing on Dec 12 2026.
 * The rules, each held by tests/unit/driver-reviews.spec.tsx:
 * - A quote is word for word what the person wrote, spelling included. A cut
 *   is shown with "…". Never add an entry that is not copied from a real
 *   review: this list once held three invented ones, which is unlawful in
 *   MAPL's main markets (FTC Act s5, Canada's Competition Act, the UK DMCC
 *   Act 2024).
 * - The one rating shown is MAPL Tours Jamaica's own (OWN_RATING), worded
 *   "5/5 on Google" by the owner. No rating or stars go on a quote: Collin's
 *   listing read 4.3 from 6 ratings, so its number stays off the page.
 * - No Review or AggregateRating markup: Google does not allow marking up
 *   reviews copied from another site.
 * - No link to the listing: it shows Collin's phone number, and on Dec 12
 *   2026 the website it links to had been hacked.
 */
/**
 * MAPL Tours Jamaica's own Google rating: 5.0 from 2 ratings on Dec 12 2026
 * (owner: "we are 5/5, so make it 5/5"). Change it when Google's figure
 * changes; never put another business's figure here.
 */
export const OWN_RATING = { score: 5, business: 'MAPL Tours Jamaica' } as const

/** The line under the Book button: the worry a rider has at that moment is being picked up on time. */
export const TRANSFER_CARD_QUOTE: TransferReview & { note: string } = {
  quote: '…he came to collect me from my hotel and was very punctual.',
  name: 'Viv Nal',
  note: 'on Google, after a rafting trip with Collin, who leads our drivers',
}

/** The band under the booking card, the fullest recommendation first. */
export const TRANSFER_REVIEWS: TransferReview[] = [
  {
    quote: 'Collin is exceptional! Highly recommend using him for any tours or transportation needs. He’s an honest person and very knowledgeable.',
    name: 'Rachael C',
    emphasis: 'Collin is exceptional!',
  },
  {
    quote: '…an excellent private driver, he took us to all the destinations… he is very knowledgeable about Jamaica.',
    name: 'Tina F',
    emphasis: 'an excellent private driver',
  },
  {
    quote: '10/10 service I personally highly recommend Collin’s service… almost everybody’s beeping just to say hi to him.',
    name: 'Diaz D',
    emphasis: '10/10 service',
  },
  {
    quote: 'What an amazing guy! Had a wonderful day and he was THE BEST tour guide. HIGHLY RECOMMEND HIM.',
    name: 'Silvia C',
    emphasis: 'HIGHLY RECOMMEND HIM',
  },
]
/**
 * What every ride's fare covers, in the two sentences the hotel pages (components/transfers/HotelIntro) and the town
 * pages (app/transfers/to/[town]) print under their heading. One copy, so the two can never say different things.
 * The party-size rule is the rate card's (getTransferPrice), held to it in tests/unit/transfer-resort-page.spec.tsx.
 */
export const RIDE_FACTS = {
  party: 'One fare covers the whole vehicle for 1 to 4 guests. It seats 7, and from 5 guests the fare is per person, never less than the fare for 4.',
  locked: 'Your fare is locked at checkout. We track your flight, so a late landing is still met at arrivals with a name sign.',
} as const

export interface TransferFaq {
  q: string
  a: string
}

export const TRANSFER_FAQS: TransferFaq[] = [
  {
    q: 'Is the price really flat for 1–4 passengers?',
    a: 'Yes. The fare shown is per vehicle, not per person, and it is all-in: nothing is added at checkout. A family of four pays the same as a solo traveler on the same route, and a round-trip fare covers both rides, to your hotel and back to the airport. Parties of five to seven are priced per person and still ride together; groups of eight or more get a custom quote with a second vehicle.',
  },
  {
    q: 'What vehicle will we ride in?',
    a: 'A private, air-conditioned minivan, reserved for your party alone. You never share it with other passengers, and it is never a shuttle or a coach. Prefer an SUV? We can arrange one at a higher rate; email contact@mapltours.com for a price.',
  },
  {
    q: 'How much luggage can we bring?',
    a: 'A suitcase each is no problem: four adults and four suitcases fit comfortably in the minivan. Travelling with more bags, golf clubs or a stroller? Add them under "Anything we should know?" at checkout and we will make sure the vehicle fits.',
  },
  {
    q: 'Are your drivers licensed and insured?',
    a: 'Yes. Your ride is provided by our licensed local transport partner, authorized for tourist airport transfers in Jamaica. The vehicle carries commercial passenger insurance, and every passenger has their own seat belt.',
  },
  {
    q: 'Will we know who our driver is?',
    a: 'Yes. Before your pickup we send your driver\'s name, the vehicle and its registration plate, and how to reach them.',
  },
  {
    q: 'What happens if my flight is delayed?',
    a: 'We track your flight in real time from the moment it leaves. If you land late, your driver adjusts, there is no delay surcharge on any booking. If your flight is cancelled outright, just let us know and we will gladly reschedule your pickup or arrange a refund.',
  },
  {
    q: 'How do I find my driver at MBJ?',
    a: 'After you clear immigration and customs, walk through the arrivals doors. Your driver will be holding a MAPL Tours Jamaica sign with your name. If you do not see them within ten minutes, contact us using the details in your confirmation email.',
  },
  {
    q: 'How do we set the pickup for our flight home?',
    a: `You choose it at checkout. Enter the time your flight home departs and we suggest a hotel pickup that leaves time for the drive and ${leadHoursText(AIRPORT_TIME_MIN)} at the airport: ${PICKUP_LEADS}. You can change it. Your driver picks you up at your hotel or villa. Any other instructions go in the "Anything we should know?" box at checkout.`,
  },
  {
    q: 'How late can I book?',
    a: `Online booking closes ${MIN_LEAD_TIME_HOURS} hours before your pickup: for the ride to your hotel, that is when your flight lands. Need a ride sooner than that? Email contact@mapltours.com with your flight number, hotel and party size, and we will tell you whether a driver is free.`,
  },
  {
    q: 'Can I pay in cash?',
    a: 'Payment is taken online up front via Stripe, in USD. That is how we keep the pricing transparent and how you get a real receipt. Cash tips for the driver are welcome but never expected.',
  },
  {
    q: 'Do you serve Kingston (KIN) and Port Antonio?',
    a: 'Yes, but those routes are priced individually rather than by zone. Use the contact form with your dates and hotel and we will quote within 24 hours.',
  },
  {
    q: 'What is your cancellation policy?',
    a: 'Flexible cancellation within 48 hours of booking. Request it from your Profile page or by replying to your confirmation email, and we review it before refunding, with a refund of the amount paid less an administration charge equivalent to ' + ADMIN_CHARGE_PERCENT + ' of the total amount of fees paid plus taxes (if applicable). Changes to your pickup run on the same 48-hour window, just contact us. After that window the fare is non-refundable, your driver is already booked and is turning down other trips. No-shows are charged in full.',
  },
]
