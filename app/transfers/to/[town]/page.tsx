import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Footer from '@/components/Footer'
import TownHotelList from '@/components/transfers/TownHotelList'
import TownStickyBar from '@/components/transfers/TownStickyBar'
import DriverReviews, { DriverQuoteLine } from '@/components/transfers/DriverReviews'
import TownMap from '@/components/transfers/TownMap'
import Arrow from '@/components/ui/Arrow'
import { HERO } from '@/lib/images'
import { ADMIN_CHARGE_RATE, CANCELLATION_WINDOW_HOURS } from '@/lib/refund-pricing'
import {
  TRANSFER_TOWNS,
  faqsFor,
  fareWords,
  townBySlug,
  townDrive,
  townDriveShort,
  townFares,
  townFareSentence,
  townHotels,
  townInWords,
  townParishes,
  townPath,
  townUsualFare,
  type TransferTown,
} from '@/lib/transfer-towns'

const SITE_URL = 'https://mapltours.com'

/**
 * Montego Bay airport to a town (owner, Dec 8 2026: "Town pages", then "the towns pages look boring long and not award
 * winning and intuitive"). Built short and answer-first:
 *   1. The top: the route as the heading, the fare most hotels pay as large numerals with what it covers, one filled
 *      action ("Find your hotel"), three reassurances, and a map that draws the road from the airport (TownMap).
 *   2. "Where are you staying?": a search and the town's hotels, each a link to its own booking page.
 *   3. The guest reviews, as on the transfer pages (Dec 12 2026, from the Dominican site), ending on "Find your hotel".
 *   4. How the ride goes, in three steps.
 *   5. The questions, folded (the first open), with the same words in the FAQPage structured data.
 *   6. The other towns.
 * One pickup quote sits under the top button, and on phones a bar (TownStickyBar) brings "Find your hotel" back.
 * Every figure is the rate card's (lib/transfer-towns); nothing here prices or takes a payment.
 * Styles: the .town-* and .tm blocks in app/globals.css.
 */
export const dynamicParams = false

export function generateStaticParams() {
  return TRANSFER_TOWNS.map((t) => ({ town: t.slug }))
}

function describe(town: TransferTown) {
  const f = townFares(town)
  return `Private transfers from Sangster (MBJ) to ${townInWords(town)}: ${fareWords(f.oneWay)} one way or ${fareWords(f.roundTrip)} round trip per vehicle, 1 to 4 guests. Every hotel's fare, flight tracked.`
}

export function generateMetadata({ params }: { params: { town: string } }): Metadata {
  const town = townBySlug(params.town)
  if (!town) return { title: 'Transfer not found', robots: { index: false, follow: false } }
  const url = `${SITE_URL}${townPath(town)}`
  const description = describe(town)
  return {
    title: town.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: town.title,
      description,
      url,
      type: 'website',
      images: [{ url: HERO.startsWith('http') ? HERO : `${SITE_URL}${HERO}`, width: 1920, height: 1080, alt: 'The north-coast road from Montego Bay, Jamaica.' }],
    },
  }
}

/* Small drawn icons (the site types no icon glyphs). Decorative: the words beside them carry the meaning. */
const Check = () => (
  <svg className="town-chip-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M5 12.5l4.2 4.2L19 7" />
  </svg>
)
const STEP_ICONS = [
  <svg key="plane" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2c.8 0 1.4.7 1.4 1.5V9l7.6 4.4v2l-7.6-2.2v4.9l2.2 1.6V21L12 20.2 8.4 21v-1.3l2.2-1.6v-4.9L3 15.4v-2L10.6 9V3.5C10.6 2.7 11.2 2 12 2z" /></svg>,
  <svg key="sign" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="11" rx="2" /><path d="M7 8h10M7 11.5h6M12 15v5" /></svg>,
  <svg key="van" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M2.5 16.5V8a2 2 0 0 1 2-2h9.5l4.5 4.5h1a2 2 0 0 1 2 2v4h-1.6M6.2 16.5h8.6" /><circle cx="8" cy="17" r="1.9" /><circle cx="17" cy="17" r="1.9" /><path d="M14 6v4.5h4.5" /></svg>,
]

export default function TownTransferPage({ params }: { params: { town: string } }) {
  const town = townBySlug(params.town)
  if (!town) notFound()

  const hotels = townHotels(town)
  const fares = townFares(town)
  const usual = townUsualFare(town)
  const drive = townDrive(town)
  const driveShort = townDriveShort(town)
  const parishes = townParishes(town)
  const sameFare = fares.oneWay.min === fares.oneWay.max && fares.roundTrip.min === fares.roundTrip.max
  const faqs = faqsFor(town)
  const others = TRANSFER_TOWNS.filter((t) => t.slug !== town.slug)
  const url = `${SITE_URL}${townPath(town)}`
  const refundPct = Math.round((1 - ADMIN_CHARGE_RATE) * 100)

  const steps = [
    { title: 'We watch your flight', body: 'Land late and your driver is still there. No charge for the wait.' },
    { title: 'Your driver meets you', body: 'Just outside arrivals, holding a sign with your name.' },
    { title: 'Straight to your hotel', body: `A private vehicle for your party alone, ${drive.words}.` },
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TaxiService',
        '@id': `${url}#service`,
        serviceType: 'Airport transfer',
        name: `Montego Bay airport (MBJ) to ${townInWords(town)} private transfer`,
        description: `${townFareSentence(town)} The drive is ${drive.words}.`,
        url,
        provider: { '@type': 'Organization', name: 'MAPL Tours Jamaica', url: SITE_URL },
        areaServed: parishes.map((p) => ({ '@type': 'AdministrativeArea', name: `${p}, Jamaica` })),
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'USD',
          lowPrice: String(fares.oneWay.min),
          highPrice: String(fares.roundTrip.max),
          offerCount: hotels.length * 2,
          availability: 'https://schema.org/InStock',
        },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: `Airport transfers to ${townInWords(town)} hotels`,
          itemListElement: hotels.map((h) => ({
            '@type': 'Offer',
            name: h.name,
            url: `${SITE_URL}/transfers/${h.id}`,
            price: String(h.oneWayUsd),
            priceCurrency: 'USD',
            priceSpecification: { '@type': 'UnitPriceSpecification', name: 'Round trip', price: String(h.roundTripUsd), priceCurrency: 'USD' },
            availability: h.reopens ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
          })),
        },
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Airport transfers', item: `${SITE_URL}/transfers` },
          { '@type': 'ListItem', position: 3, name: town.name, item: url },
        ],
      },
    ],
  }

  return (
    <div className="town-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="town-hero">
        <div className="container town-wrap town-hero-grid">
          <div className="town-hero-head">
            <nav aria-label="Breadcrumb" className="town-crumbs">
              <Link href="/transfers">Airport transfers</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">{town.name}</span>
            </nav>
            <h1 className="town-h1">{town.heading}</h1>
          </div>

          <div className="town-price">
            <p className="town-price-who">
              {usual.every ? 'Every hotel here' : `Most hotels here (${usual.count} of ${usual.of})`}
            </p>
            <div className="town-price-row">
              <p className="town-price-fare">
                <span className="town-amt">${usual.oneWayUsd}</span> <span className="town-unit">one way</span>
              </p>
              <p className="town-price-fare">
                <span className="town-amt">${usual.roundTripUsd}</span> <span className="town-unit">round trip</span>
              </p>
            </div>
            <p className="town-price-note">
              For the whole vehicle, 1 to 4 guests. All-in, and locked when you pay.
              {usual.every ? '' : ` Every hotel's own fare is in the list (${fareWords(fares.oneWay)} one way).`}
            </p>
            <a href="#hotels" id="town-cta" className="town-cta">
              Find your hotel
              <Arrow dir="down" />
            </a>
            <DriverQuoteLine className="town-proof" />
          </div>

          <div className="town-hero-map">
            <TownMap town={town} drive={driveShort} />
          </div>

          <ul className="town-chips" aria-label="Every ride includes">
            <li><Check />Flight tracked</li>
            <li><Check />Met at arrivals with your name</li>
            <li><Check />{refundPct}% back if you cancel within {CANCELLATION_WINDOW_HOURS} hours of booking</li>
          </ul>
        </div>
      </section>

      <section className="town-hotels" id="hotels" aria-labelledby="town-hotels-h">
        <div className="container town-wrap">
          <h2 id="town-hotels-h" className="town-h2">Where are you staying?</h2>
          <p className="town-lede">Pick your hotel to book the ride on its own page.</p>
          <TownHotelList hotels={hotels} townName={town.name} search={hotels.length > 10} sameFare={sameFare} labelledBy="town-hotels-h" />
        </div>
      </section>

      <DriverReviews
        className="drv--town"
        action={{ label: 'Find your hotel', href: '#hotels', arrow: 'up', note: `${fareWords(fares.oneWay)} one way from MBJ, for the whole vehicle and 1 to 4 guests.` }}
      />

      <section className="town-steps" aria-labelledby="town-steps-h">
        <div className="container town-wrap">
          <h2 id="town-steps-h" className="town-h2">How the ride goes</h2>
          <ol className="town-steps-list">
            {steps.map((s, i) => (
              <li key={s.title} className="town-step">
                <span className="town-step-icon">{STEP_ICONS[i]}</span>
                <span className="town-step-text">
                  <span className="town-step-title">{s.title}</span>
                  <span className="town-step-body">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="town-faq" aria-labelledby="town-faq-h">
        <div className="container town-wrap">
          <h2 id="town-faq-h" className="town-h2">Questions about the ride to {townInWords(town)}</h2>
          <div className="town-faq-list">
            {faqs.map((f, i) => (
              <details key={f.q} className="town-faq-item" open={i === 0}>
                <summary><h3>{f.q}</h3></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <nav className="town-others" aria-labelledby="town-others-h">
        <div className="container town-wrap">
          <h2 id="town-others-h" className="town-h2">Other towns we drive to</h2>
          <ul className="town-others-list">
            {others.map((t) => (
              <li key={t.slug}>
                <Link href={townPath(t)} prefetch={false} className="town-other">
                  <span className="town-other-name">{t.name}</span>{' '}
                  <span className="town-other-meta">from ${townFares(t).oneWay.min}, {townDriveShort(t)}</span>
                  <Arrow className="town-row-arrow" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="town-all">
            <Link href="/transfers">All airport transfers, and the fare for any hotel</Link>
          </p>
        </div>
      </nav>
      <TownStickyBar price={`$${usual.oneWayUsd} one way`} who={usual.every ? 'Every hotel here' : 'Most hotels here'} />
      <Footer />
    </div>
  )
}
