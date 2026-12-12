import Arrow from '@/components/ui/Arrow'
import { OWN_RATING, TRANSFER_CARD_QUOTE, TRANSFER_REVIEWS, type TransferReview } from '@/lib/airport-transfers-content'

/**
 * Proof beside the booking decision (owner, Dec 12 2026): one line under the
 * Book button and three quotes right below the card. The words and the rules
 * for them live in lib/airport-transfers-content. Styles: the `.drv-` block in
 * globals.css. Above the heading, our own Google rating; under it, whose
 * reviews these are.
 */

/** One short quote under the Book button, where the decision is made. */
export function DriverQuoteLine() {
  return (
    <figure className="drv-line">
      <blockquote>
        <p>“{TRANSFER_CARD_QUOTE.quote}”</p>
      </blockquote>
      <figcaption>
        <strong>{TRANSFER_CARD_QUOTE.name}</strong> {TRANSFER_CARD_QUOTE.note}
      </figcaption>
    </figure>
  )
}

/** The quote exactly as written, with its selling words set heavier so a scan lands on them. */
function Words({ quote, emphasis }: TransferReview) {
  const at = emphasis ? quote.indexOf(emphasis) : -1
  if (!emphasis || at < 0) return <>{quote}</>
  return <>{quote.slice(0, at)}<strong>{emphasis}</strong>{quote.slice(at + emphasis.length)}</>
}

/**
 * `action` is the page's own next step, kept beside the proof: the same Book
 * button as the card once a fare is showing, else the way back to pick a hotel.
 */
export default function DriverReviews({ action }: { action?: { label: string; onClick: () => void } }) {
  if (TRANSFER_REVIEWS.length === 0) return null
  return (
    <section className="xfer-proof drv" aria-labelledby="drv-title">
      <div className="container drv-inner">
        <header className="drv-head">
          <p className="drv-rating">
            <span className="drv-stars" aria-hidden="true">{'★'.repeat(OWN_RATING.score)}</span>
            <span>
              <strong>{OWN_RATING.score}/{OWN_RATING.score}</strong> on Google
            </span>
          </p>
          <h2 id="drv-title" className="drv-title">
            Customers highly recommend <em>our driver.</em>
          </h2>
          <p className="drv-sub">Google reviews of Collin, our lead driver</p>
        </header>
        <ul className="drv-list">
          {TRANSFER_REVIEWS.map((r) => (
            <li key={r.name}>
              <figure className="drv-card">
                <span className="drv-mark" aria-hidden="true">“</span>
                <blockquote>
                  <p><Words {...r} /></p>
                </blockquote>
                <figcaption>
                  <strong>{r.name}</strong>
                  <span>Google review</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
        {action ? (
          <div className="drv-action">
            <button type="button" className="btn-primary drv-back" onClick={action.onClick}>{action.label}<Arrow /></button>
            <p className="drv-note">Flat fare, met at arrivals with a name sign.</p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
