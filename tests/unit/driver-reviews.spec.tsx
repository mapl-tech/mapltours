/**
 * The Google reviews of Collin on the transfers pages (owner, Dec 12 2026).
 * The rules in lib/airport-transfers-content, held here: every quote is word
 * for word what the reviewer wrote, the only rating is MAPL's own, no stars go
 * on a quote, Collin is introduced at the Book button, nothing links out and
 * nothing is marked up as a review.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import DriverReviews, { DriverQuoteLine } from '../../components/transfers/DriverReviews'
import { OWN_RATING, TRANSFER_CARD_QUOTE, TRANSFER_REVIEWS } from '../../lib/airport-transfers-content'

/** The reviews as the owner copied them from Collin's Google listing (the parts Google showed). */
const ORIGINALS: Record<string, string> = {
  'Rachael C': 'Collin is exceptional! Highly recommend using him for any tours or transportation needs. He’s an honest person and very knowledgeable.',
  'Viv Nal': 'I booked bamboo rafting with Collin he was very professional and friendly he came to collect me from my hotel and was very punctual. The tour took a few hours and was very relaxing and I would recommend Collin to anyone looking to come to Montego Bay',
  'Tina F': 'Colin was an excellent private driver, he took us to all the destinations. We wanted to see we hired him for five days. He even took us in the mountains and other surprised destinations he is very knowledgeable about Jamaica. Definitely',
  'Diaz D': '10/10 service I personally highly recommend Collin’s service. Collin the guy who owns it everybody knows him you’ll be driving and almost everybody’s beeping just to say hi to him. He told us about how the Donkeys protect the crop and the',
  'Silvia C': 'What an amazing guy! Had a wonderful day and he was THE BEST tour guide. HIGHLY RECOMMEND HIM.',
}

const ALL = [TRANSFER_CARD_QUOTE, ...TRANSFER_REVIEWS]
const html = renderToStaticMarkup(<><DriverQuoteLine /><DriverReviews /></>)

describe('the quotes', () => {
  test.each(ALL.map((r) => [r.name, r.quote] as const))('%s is quoted word for word, cuts marked', (name, quote) => {
    const original = ORIGINALS[name]
    expect(original, `no original on record for ${name}`).toBeTruthy()
    let from = 0
    for (const piece of quote.split('…').map((p) => p.trim()).filter(Boolean)) {
      const at = original.indexOf(piece, from)
      expect(at, `"${piece}" is not in ${name}'s review, in order`).toBeGreaterThanOrEqual(0)
      from = at + piece.length
    }
  })

  test('the heavier words are words of that quote, exactly', () => {
    for (const r of TRANSFER_REVIEWS) {
      expect(r.emphasis, r.name).toBeTruthy()
      expect(r.quote, r.name).toContain(r.emphasis as string)
      expect(html).toContain(`<strong>${r.emphasis}</strong>`)
    }
  })

  test('nobody is quoted twice', () => {
    expect(new Set(ALL.map((r) => r.name)).size).toBe(ALL.length)
  })
})

describe('on the page', () => {
  test('the one rating is MAPL’s own, with no date and nothing from Collin’s listing', () => {
    expect(OWN_RATING).toEqual({ score: 5, business: 'MAPL Tours Jamaica' })
    const rating = html.match(/<p class="drv-rating">([\s\S]*?)<\/p>/)?.[1].replace(/<!-- -->/g, '') ?? ''
    expect(rating).toContain('<span aria-hidden="true">5/5</span><span class="visually-hidden">5 out of 5</span>')
    expect(rating).toContain('<span class="drv-rating-text">on Google</span>')
    // The words on the page, without the drawings (their path numbers are not words).
    expect(html.replace(/<svg[\s\S]*?<\/svg>/g, '')).not.toMatch(/4\.3|December|ratings/)
    // Stars on our rating only, never on a quote.
    expect(html.match(/d="M12 2\.6/g)).toHaveLength(5)
    expect(rating.match(/d="M12 2\.6/g)).toHaveLength(5)
  })

  test('the band pages through every quote, and nothing moves on its own', () => {
    const cards = Array.from(html.matchAll(/<strong class="drv-name">([^<]+)<\/strong>/g), (m) => m[1])
    expect(cards).toEqual(TRANSFER_REVIEWS.map((r) => r.name))
    expect(html.match(/<span class="drv-src">Google review<\/span>/g)).toHaveLength(TRANSFER_REVIEWS.length)
    expect(html).toContain('aria-label="Previous reviews"')
    expect(html).toContain('aria-label="Next reviews"')
    expect(html).toContain('<p class="drv-eyebrow">Guest reviews</p>')
    expect(readFileSync('components/transfers/DriverReviews.tsx', 'utf8')).not.toContain('setInterval')
  })

  test('Collin is introduced at the Book button, the lead quote names him, and nothing links out', () => {
    expect(html).toContain('Collin, who leads our drivers</figcaption>')
    expect(TRANSFER_REVIEWS[0].quote).toContain('Collin')
    expect(html).not.toMatch(/<a[\s>]|google\.com|share\.google/)
  })

  test('the title is the owner’s, about us', () => {
    const title = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? ''
    expect(title.replace(/<[^>]+>/g, '').trim()).toBe('Customers highly recommend us.')
  })

  test('the next step sits under the proof: Book with the fare once there is one, else back to the card', () => {
    const booked = renderToStaticMarkup(<DriverReviews action={{ label: 'Book for $44.00', onClick: () => {} }} />)
    expect(booked).toMatch(/<button type="button" class="drv-back">Book for \$44\.00/)
    expect(html).not.toContain('drv-back')
    // Phones have the sticky Book bar for this, so the button is not shown twice there.
    expect(readFileSync('app/globals.css', 'utf8')).toMatch(/@media \(max-width: 600px\) \{[^}]*\n  \.drv-action \{ display: none; \}/)
    const view = readFileSync('components/transfers/TransfersView.tsx', 'utf8')
    expect(view).toContain('? { label: `Book for ${formatUsd(quote.priceUsd)}`, onClick: handleBook }')
    expect(view).toContain(": { label: 'Get my price', onClick: () => scrollToQuote(true), arrow: 'up' }")
  })

  test('no transfers page marks them up as reviews', () => {
    for (const page of ['app/transfers/page.tsx', 'app/transfers/[resort]/page.tsx', 'app/transfers/to/[town]/page.tsx']) {
      expect(readFileSync(page, 'utf8'), page).not.toMatch(/aggregateRating|AggregateRating|'@type':\s*'Review'/)
    }
  })

  test('the line sits under the Book button and the band under the card, before why-us, phones included', () => {
    const view = readFileSync('components/transfers/TransfersView.tsx', 'utf8')
    const cancel = view.indexOf('Flexible cancellation within 48 hours of booking.')
    const line = view.indexOf('<DriverQuoteLine />')
    const card = view.indexOf('<section id="quote"')
    const reviews = view.indexOf('<DriverReviews\n')
    const why = view.indexOf('<section className="xfer-why-section">')
    expect(card).toBeLessThan(cancel)
    expect(cancel).toBeLessThan(line)
    expect(line).toBeLessThan(reviews)
    expect(reviews).toBeLessThan(why)
    // Phones order every section by hand; an unordered one jumps above the card.
    expect(readFileSync('app/globals.css', 'utf8')).toMatch(/\.xfer-page > \.xfer-proof \{ order: 3; \}/)
    expect(view).toContain('.xfer-page > .xfer-routes-section { order: 4; }')
  })
})
