/**
 * Keyboard and screen reader repairs brought over from the Dominican Republic
 * site (owner, Dec 12 2026). The repo has no DOM library, so these pin the
 * code; the behaviour itself was checked in a browser.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const src = (p: string) => readFileSync(p, 'utf8')

describe('the language and currency menu', () => {
  const s = src('components/LanguageSwitcher.tsx')
  test('says whether it is open and what it is', () => {
    expect(s).toContain('aria-expanded={open}')
    expect(s).toContain("<span className=\"visually-hidden\">{t('Language and currency')}: </span>")
    expect(src('lib/i18n.ts').match(/'Language and currency': '/g)).toHaveLength(7)
  })
  test('closes on Escape back to its button, and only itself inside the phone menu', () => {
    expect(s).toContain("if (e.key !== 'Escape') return")
    expect(s).toContain('e.stopPropagation()')
    expect(s).toContain("window.addEventListener('keydown', onKey, true)")
    expect(s).toContain('toggle.current?.focus({ preventScroll: true })')
  })
})

describe('the added-to-trip notice', () => {
  const s = src('components/TripNotice.tsx')
  test('announces from a status region that is always in the page', () => {
    // No early return before the region: it must exist before the words arrive.
    expect(s).not.toMatch(/if \(!notice\) return null/)
    expect(s).toContain('<div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">')
    expect(s.match(/role="status"/g)).toHaveLength(1)
  })
})

describe('the phone menu', () => {
  const s = src('components/TopNav.tsx')
  test('Escape returns to the Menu button and Tab stays inside', () => {
    expect(s).toContain('else if (showMenu) menuBtnRef.current?.focus({ preventScroll: true })')
    expect(s).toContain('const sheet = showSearch ? searchSheetRef.current : showMenu ? menuSheetRef.current : null')
    expect(s).toContain('ref={menuSheetRef}')
    expect(s).toContain('ref={menuBtnRef}')
  })
})

describe('a travel companion’s cancellation email', () => {
  test('reads as cancelled, not as a success', () => {
    expect(src('emails/TravelPartyCancelled.tsx')).toContain("<Text style={{ ...s.eyebrow, color: '#6E6A62' }}>Trip cancelled</Text>")
  })
})
