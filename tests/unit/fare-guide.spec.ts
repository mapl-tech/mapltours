/**
 * The Montego Bay airport fare guide (owner, Dec 12 2026, from the Dominican
 * site): every figure is the rate card's, each town links its page, and the
 * questions are the transfer pages' own.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { BLOG_POSTS, type BlogBlock } from '../../lib/blog'
import { getTransferPrice, MAX_TRANSFER_PASSENGERS } from '../../lib/airport-transfers'
import { TRANSFER_TOWNS, townHotels, townUsualFare } from '../../lib/transfer-towns'

const post = BLOG_POSTS.find((p) => p.slug === 'montego-bay-airport-transfer-prices')!
const tables = post.body.filter((b): b is Extract<BlogBlock, { type: 'table' }> => b.type === 'table')
const faq = post.body.flatMap((b) => (b.type === 'faq' ? b.items : []))

describe('the fare guide', () => {
  test('is published and dated today, so the blog leads with it', () => {
    expect(post).toBeTruthy()
    expect(post.publishedAt).toBe('2026-12-12')
    expect(post.excerpt.length).toBeLessThanOrEqual(160)
    expect(post.title).not.toContain('—')
  })

  test('the town table is the usual fare on each town page, linked to it', () => {
    const [fares] = tables
    expect(fares.head).toEqual(['Town', 'One way', 'Round trip', 'Drive'])
    expect(fares.rows).toHaveLength(TRANSFER_TOWNS.length)
    TRANSFER_TOWNS.forEach((t, i) => {
      const u = townUsualFare(t)
      expect(fares.rows[i][0]).toBe(`[${t.name}](/transfers/to/${t.slug})`)
      expect(fares.rows[i].slice(1, 3)).toEqual([`$${u.oneWayUsd}`, `$${u.roundTripUsd}`])
    })
  })

  test('the group table is what most hotels in each town charge a party of 4 to 7 at checkout', () => {
    const groups = tables[1]
    expect(MAX_TRANSFER_PASSENGERS).toBe(7)
    expect(groups.head).toEqual(['Town', '4 guests', '5', '6', '7'])
    TRANSFER_TOWNS.forEach((t, i) => {
      const open = townHotels(t).filter((h) => !h.other && !h.reopens)
      const same = open.filter((h) => [4, 5, 6, 7].every((n, k) => groups.rows[i][k + 1] === `$${getTransferPrice(h.id, 'one_way', n)}`))
      // A clear majority of the town's open hotels charge exactly this row.
      expect(same.length / open.length, t.slug).toBeGreaterThan(0.5)
    })
  })

  test('its questions are answered from the card and the transfer pages', () => {
    expect(faq).toHaveLength(7)
    for (const slug of ['negril', 'ocho-rios', 'montego-bay']) {
      const t = TRANSFER_TOWNS.find((x) => x.slug === slug)!
      const u = townUsualFare(t)
      const q = faq.find((f) => f.q === `How much is a private transfer from Montego Bay airport to ${t.name}?`)!
      expect(q.a).toContain(`$${u.oneWayUsd} one way or $${u.roundTripUsd} round trip`)
    }
  })

  test('the page draws tables a phone can scroll, links in a readable gold, and names the brand as the author', () => {
    const page = readFileSync('app/blog/[slug]/page.tsx', 'utf8')
    expect(page).toContain('<div className="blog-table" role="region" aria-label={block.caption} tabIndex={0}>')
    expect(page).toContain('<th scope="row">')
    expect(page).toContain("color: 'var(--gold-text)', textDecoration: 'underline'")
    expect(page).not.toMatch(/author: \{\s*'@type': 'Person'/)
  })
})
