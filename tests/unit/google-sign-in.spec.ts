import { describe, test, expect, vi, afterEach } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { webcrypto } from 'node:crypto'
import {
  GOOGLE_FAILED_MESSAGE, GOOGLE_IDENTITY_SRC, GOOGLE_SIGN_IN_CLIENT_ID, GOOGLE_UNAVAILABLE_MESSAGE,
  googleProblemMessage, loadGoogleIdentity, makeNonce,
} from '@/lib/google-sign-in'

/**
 * Google sign-in (lib/google-sign-in, components/GoogleSignInButton).
 *
 * The button is Google's own, handing Supabase an ID token (signInWithIdToken) with a nonce, so Google's window names
 * mapltours.com. The old redirect sign-in returned through eybeezhvuokziyczkkkl.supabase.co, which Google's window
 * named instead (owner, Dec 12 2026: "this needs to be the site domain here").
 */

afterEach(() => vi.unstubAllGlobals())

describe('the nonce that ties a token to the page', () => {
  test('Google gets the SHA-256 of what Supabase gets, in hex; each one fresh', async () => {
    if (!globalThis.crypto?.subtle) vi.stubGlobal('crypto', webcrypto)
    const a = await makeNonce()
    const b = await makeNonce()
    expect(a.raw).not.toBe(b.raw)
    expect(Buffer.from(a.raw, 'base64')).toHaveLength(32)
    const expected = Buffer.from(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(a.raw))).toString('hex')
    expect(a.hashed).toBe(expected)
    expect(a.hashed).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('loading Google\'s script', () => {
  const page = () => {
    const added: { src: string; async: boolean; onload?: () => void; onerror?: () => void; remove: () => void }[] = []
    const win: { google?: unknown } = {}
    vi.stubGlobal('window', win)
    vi.stubGlobal('document', {
      createElement: () => ({ src: '', async: false, remove: vi.fn() }),
      head: { appendChild: (s: (typeof added)[number]) => added.push(s) },
    })
    return { added, win }
  }

  test('once per page; a failed load is tried again on the next button', async () => {
    const { added, win } = page()
    const first = loadGoogleIdentity()
    const second = loadGoogleIdentity()
    expect(added).toHaveLength(1)
    expect(added[0].src).toBe(GOOGLE_IDENTITY_SRC)
    added[0].onerror?.()
    await expect(first).rejects.toThrow(/did not load/)
    await expect(second).rejects.toThrow(/did not load/)
    const retry = loadGoogleIdentity()
    expect(added).toHaveLength(2)
    win.google = { accounts: { id: {} } }
    added[1].onload?.()
    await expect(retry).resolves.toBe(win.google)
  })
})

describe('what the pages say', () => {
  test('a script that did not load and a sign-in that did not finish, in plain words', () => {
    expect(googleProblemMessage('unavailable')).toBe(GOOGLE_UNAVAILABLE_MESSAGE)
    expect(googleProblemMessage('failed')).toBe(GOOGLE_FAILED_MESSAGE)
    expect(GOOGLE_UNAVAILABLE_MESSAGE).toBe('Google sign-in did not load. Reload the page to try again.')
    expect(GOOGLE_FAILED_MESSAGE).toBe('Google sign-in did not finish. Try again in a moment.')
    for (const m of [GOOGLE_UNAVAILABLE_MESSAGE, GOOGLE_FAILED_MESSAGE]) expect(m).not.toMatch(/[—–]/)
  })
})

describe('Google\'s own button, with the site\'s own client', () => {
  test('the client is the Google web client Supabase holds, and the script is Google\'s', () => {
    expect(GOOGLE_SIGN_IN_CLIENT_ID).toBe('838817693319-t61f74iudmdn3n8ngb46e20bc5jo44t8.apps.googleusercontent.com')
    expect(GOOGLE_IDENTITY_SRC).toBe('https://accounts.google.com/gsi/client')
  })

  test('the button hands Supabase the token with the raw nonce, gives Google the hashed one, and never redirects', () => {
    const src = readFileSync('components/GoogleSignInButton.tsx', 'utf8')
    expect(src).toContain('client_id: GOOGLE_SIGN_IN_CLIENT_ID')
    expect(src).toContain('nonce: nonce.hashed')
    expect(src).toContain("signInWithIdToken({ provider: 'google', token: credential, nonce: nonce.raw })")
    expect(src).not.toMatch(/signInWithOAuth\(/)
  })

  // Where each sign-in goes, and whether it drops the account already signed in first.
  const callers: [string, RegExp][] = [
    ['app/login/page.tsx', /<GoogleSignInButton\s+returnPath=\{redirect\}\s+onProblem=/],
    ['app/driver/login/page.tsx', /<GoogleSignInButton returnPath="\/driver" onProblem=\{setProblem\} \/>/],
    ['components/admin/AdminSignIn.tsx', /<GoogleSignInButton returnPath=\{next\} signOutFirst=\{signedIn\} onProblem=\{setFailed\} \/>/],
    ['components/referrals/ReferralLogin.tsx', /<GoogleSignInButton returnPath="\/referrals" signOutFirst=\{!!signedInAs\} onProblem=\{setFailed\} \/>/],
    ['components/referrals/ReferralApp.tsx', /<GoogleSignInButton returnPath="\/referrals" signOutFirst onProblem=/],
  ]
  test.each(callers)('%s signs in with Google\'s button, to the right place', (file, button) => {
    const src = readFileSync(file, 'utf8')
    expect(src).toMatch(button)
    expect(src).not.toMatch(/signInWithOAuth\(/)
  })

  test('the guest login still checks where it sends a guest after signing in', () => {
    const src = readFileSync('app/login/page.tsx', 'utf8')
    expect(src).toContain("const redirect = getSafeRedirect(searchParams.get('redirect'))")
  })

  test('no file anywhere signs in with Google by redirect, which would bring back Supabase\'s address', () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : []
    })
    const offenders = ['app', 'components', 'lib'].flatMap(walk).filter((f) => /signInWithOAuth\(/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })

  test('the content policy allows Google\'s script, style, frame and calls', () => {
    const cfg = readFileSync('next.config.mjs', 'utf8')
    for (const d of ['script-src', 'style-src', 'frame-src', 'connect-src']) {
      expect(cfg.match(new RegExp(`"${d} [^"]*`))?.[0], d).toContain('https://accounts.google.com')
    }
  })
})
