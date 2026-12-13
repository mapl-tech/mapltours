import type { Metadata } from 'next'
import PartnerView, { type PartnerReferralTerms } from '@/components/PartnerView'
import { experiences } from '@/lib/experiences'
import { PLACES } from '@/lib/places'
import { CANCELLATION_WINDOW_HOURS } from '@/lib/refund-pricing'
import { DEFAULT_COMMISSION_PERCENT, MAX_LIVE_CODES, PAYOUT_DAY_OF_MONTH, REFERRAL_DISCOUNT_PERCENT, percentText } from '@/lib/referrals/rules'

/**
 * The referral program's figures, read from the rules the program itself runs
 * on (lib/referrals/rules, the same numbers the referral terms print), so this
 * page can only say what the program pays. Read here, on the server, because
 * the rules module imports the whole rate card.
 */
const REFERRAL: PartnerReferralTerms = {
  rate: percentText(DEFAULT_COMMISSION_PERCENT),
  discount: percentText(REFERRAL_DISCOUNT_PERCENT),
  maxCodes: MAX_LIVE_CODES,
  payoutDay: PAYOUT_DAY_OF_MONTH,
  windowHours: CANCELLATION_WINDOW_HOURS,
}

export const metadata: Metadata = {
  title: 'Partner With Us: List an Experience or Refer Guests',
  description:
    `Guides, tour companies, drivers and restaurants: reach travellers before they land. Hotels, hosts and creators: your guests get ${REFERRAL.discount} off and you earn ${REFERRAL.rate}.`,
  alternates: { canonical: 'https://mapltours.com/partner' },
  openGraph: {
    title: 'Partner With MAPL Tours Jamaica',
    description:
      'You know Jamaica. We will bring you the guests. Partner with MAPL Tours Jamaica to reach travellers looking for exactly what you run.',
    url: 'https://mapltours.com/partner',
    type: 'website',
    // A page that sets its own openGraph loses the site's share image unless
    // it names one.
    images: [{ url: 'https://mapltours.com/opengraph-image?v=2', width: 1200, height: 630 }],
  },
}

export default function PartnerPage() {
  // Counted here, on the server, so the page's sentence about what is on the
  // site is always the catalogue's own count and the lists stay out of the
  // browser bundle.
  return <PartnerView experienceCount={experiences.length} placeCount={PLACES.length} referral={REFERRAL} />
}
