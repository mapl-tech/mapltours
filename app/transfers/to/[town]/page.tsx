import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Footer from '@/components/Footer'
import TownHotelList from '@/components/transfers/TownHotelList'
import Arrow from '@/components/ui/Arrow'
import { HERO } from '@/lib/images'
import { RIDE_FACTS } from '@/lib/airport-transfers-content'
import { ADMIN_CHARGE_RATE, CANCELLATION_SUMMARY, CANCELLATION_WINDOW_HOURS } from '@/lib/refund-pricing'
import {
  TRANSFER_TOWNS,
  fareWords,
  faqsFor,
  townBySlug,
  townDrive,
  townFares,
  townFareSentence,
  townHotels,
  townInWords,
  townParishes,
  townPath,
  type TransferTown,
} from '@/lib/transfer-towns'

const SITE_URL = 'https://mapltours.com'

/**
 * Montego Bay airport to a town: every hotel we drive to there, with its fares, and the answers a traveller (or an
 * AI assistant answering one) looks for: what it costs, how long the drive is, what the fare covers.
 *
 * Owner, Dec 8 2026 ("Town pages", for ChatGPT referrals). Every figure is the rate card's (lib/transfer-towns), every
 * hotel links to its own page, and that page's quote card books it: nothing here prices or takes a payment.
 * Styles: the .town-* block in app/globals.css.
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

export default function TownTransferPage({ params }: { params: { town: string } }) {
  const town = townBySlug(params.town)
  if (!town) notFound()

  const hotels = townHotels(town)
  const fares = townFares(town)
  const drive = townDrive(town)
  const parishes = townParishes(town)
  const sameFare = fares.oneWay.min === fares.oneWay.max && fares.roundTrip.min === fares.roundTrip.max
  const faqs = faqsFor(town)
  const others = TRANSFER_TOWNS.filter((t) => t.slug !== town.slug)
  const url = `${SITE_URL}${townPath(town)}`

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

      <section className="town-top">
        <div className="container town-wrap">
          <nav aria-label="Breadcrumb" className="town-crumbs">
            <Link href="/transfers">Airport transfers</Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{town.name}</span>
          </nav>
          <h1 className="town-h1">{town.heading}</h1>
          <p className="town-fare">
            Private transfer from Sangster (MBJ): <strong>{fareWords(fares.oneWay)}</strong> one way or{' '}
            <strong>{fareWords(fares.roundTrip)}</strong> round trip for the whole vehicle, 1 to 4 guests
            {sameFare ? '' : ', depending on the hotel'}.
          </p>
          <dl className="town-glance">
            <div>
              <dt>Drive from MBJ</dt>
              <dd>{drive.words.charAt(0).toUpperCase() + drive.words.slice(1)}</dd>
            </div>
            <div>
              <dt>Your flight</dt>
              <dd>Tracked, and met with a name sign</dd>
            </div>
            <div>
              <dt>If plans change</dt>
              <dd>{Math.round((1 - ADMIN_CHARGE_RATE) * 100)}% back if you cancel within {CANCELLATION_WINDOW_HOURS} hours of booking</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="town-hotels" aria-labelledby="town-hotels-h">
        <div className="container town-wrap">
          <h2 id="town-hotels-h" className="town-h2">Choose your hotel</h2>
          <p className="town-lede">Tap your hotel to book it. Your fare is locked when you pay.</p>
          <TownHotelList hotels={hotels} townName={town.name} search={hotels.length > 10} sameFare={sameFare} />
        </div>
      </section>

      <section className="town-facts" aria-labelledby="town-facts-h">
        <div className="container town-wrap">
          <h2 id="town-facts-h" className="town-h2">How the fare works</h2>
          <ul className="town-facts-list">
            <li>{RIDE_FACTS.party}</li>
            <li>{RIDE_FACTS.locked}</li>
            <li>{CANCELLATION_SUMMARY.lead}</li>
          </ul>
        </div>
      </section>

      <section className="town-faq" aria-labelledby="town-faq-h">
        <div className="container town-wrap">
          <h2 id="town-faq-h" className="town-h2">Questions about the ride to {townInWords(town)}</h2>
          <div className="town-faq-list">
            {faqs.map((f) => (
              <div key={f.q} className="town-faq-item">
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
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
                  <span className="town-other-fare">from ${townFares(t).oneWay.min} one way</span>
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
      <Footer />
    </div>
  )
}
