import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import PolicyLink, { POLICY_LAYER } from '../../components/PolicyLink'

const src = (f: string) => readFileSync(f, 'utf8')

/**
 * Dec 21 2026 (owner: "When someone clicks Full policy, show the policy as a popup and not redirect to a new page").
 * "Full policy", under a tour's price on the reel's desktop panel and in the tour's details dialog, opened /terms in a
 * new tab, which takes a guest who is choosing a tour off the tour. It now opens the same cancellation popup the
 * checkout uses (LegalModal, led by the plain-language answer), in place.
 */
describe('"Full policy" opens the policy in place', () => {
  test('it is a button that says it opens a dialog, with no address to open in a tab', () => {
    const html = renderToStaticMarkup(<PolicyLink style={{ color: 'white' }}>Full policy</PolicyLink>)
    expect(html).toContain('<button')
    expect(html).toContain('type="button"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('>Full policy</button>')
    expect(html).toContain('color:white')
    expect(html).not.toContain('href=')
    expect(html).not.toContain('target=')
    expect(html).not.toContain('role="dialog"') // closed until it is pressed
  })

  test('both places use it, and neither sends the guest to /terms in a new tab any more', () => {
    for (const f of ['components/ExperienceDetail.tsx', 'components/TourDetailsSheet.tsx']) {
      const s = src(f)
      expect(s, f).toContain("import PolicyLink from './PolicyLink'")
      expect(s, f).toMatch(/<PolicyLink[ >]/)
      expect(s, f).not.toMatch(/href="\/terms"/)
      expect(s, f).not.toContain('opens in a new tab')
    }
  })

  test('it opens the cancellation popup, portaled to the body, with clicks kept inside it', () => {
    const s = src('components/PolicyLink.tsx')
    expect(s).toContain('<LegalModal kind="terms" answer="cancellation"')
    expect(s).toContain('document.body')
    expect(s).toContain('createPortal(')
    expect(s).toMatch(/onClick=\{\(e\) => e\.stopPropagation\(\)\}/)
  })

  test('the popup sits above the details dialog and below the trip notice, whatever LegalModal\'s own layers are', () => {
    const sheet = Number(/position: 'fixed', inset: 0, zIndex: (\d+)/.exec(src('components/TourDetailsSheet.tsx'))?.[1])
    const notice = Number(/position: 'fixed', zIndex: (\d+)/.exec(src('components/TripNotice.tsx'))?.[1])
    expect(sheet).toBeGreaterThan(0)
    expect(POLICY_LAYER).toBeGreaterThan(sheet)
    expect(POLICY_LAYER).toBeLessThan(notice)
    // LegalModal is shared with the checkout and its layers are pinned (consent-wiring.spec); the lift is the wrapper's.
    expect(src('components/checkout/LegalModal.tsx')).toContain('zIndex: 1000')
    expect(src('components/PolicyLink.tsx')).toMatch(/position: 'relative', zIndex: POLICY_LAYER/)
  })
})
