/**
 * The town pages carry the guest proof and keep their one action in reach
 * (owner, Dec 12 2026, from the Dominican site): a pickup quote under the top
 * button, the review band after the hotels, and on phones a bar that brings
 * "Find your hotel" back.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import TownTransferPage from '../../app/transfers/to/[town]/page'
import { TRANSFER_TOWNS, townUsualFare } from '../../lib/transfer-towns'
import { TRANSFER_CARD_QUOTE, TRANSFER_REVIEWS } from '../../lib/airport-transfers-content'

describe.each(TRANSFER_TOWNS.map((t) => [t.slug, t] as const))('%s', (slug, town) => {
  const html = renderToStaticMarkup(TownTransferPage({ params: { town: slug } }))

  test('the pickup quote sits under the top button', () => {
    const button = html.indexOf('id="town-cta"')
    const quote = html.indexOf('<figure class="drv-line town-proof">')
    expect(button).toBeGreaterThan(0)
    expect(quote).toBeGreaterThan(button)
    expect(quote).toBeLessThan(html.indexOf('id="hotels"'))
    expect(html).toContain(TRANSFER_CARD_QUOTE.quote)
  })

  test('the review band follows the hotels and ends on the page’s action, as a link', () => {
    expect(html.indexOf('class="xfer-proof drv drv--town"')).toBeGreaterThan(html.indexOf('id="hotels"'))
    expect(html).toContain('<a class="drv-back" href="#hotels">Find your hotel')
    expect(html).toContain('one way from MBJ, for the whole vehicle and 1 to 4 guests.')
    for (const r of TRANSFER_REVIEWS) expect(html).toContain(`>${r.name}</strong>`)
  })

  test('the phone bar repeats the fare the top shows, hidden until it is needed', () => {
    const usual = townUsualFare(town)
    const bar = html.match(/<div class="town-bar" aria-hidden="true">[\s\S]*?<\/div>/)?.[0] ?? ''
    expect(bar).toContain(`<span class="town-bar-label">$${usual.oneWayUsd} one way</span>`)
    expect(bar).toContain(`<span class="town-bar-fare">${usual.every ? 'Every hotel here' : 'Most hotels here'}</span>`)
    expect(bar).toContain('tabindex="-1"')
  })
})

test('one offer at a time: the band’s button hides where the bar shows, and the bar is for phones', () => {
  const css = readFileSync('app/globals.css', 'utf8')
  expect(css).toContain('@media (max-width: 899px) { .drv--town .drv-action { display: none; } }')
  expect(css).toContain('@media (min-width: 900px) { .town-bar { display: none; } }')
})
