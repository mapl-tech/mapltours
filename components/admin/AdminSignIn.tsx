'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export type AdminSignInState = 'signed_out' | 'not_admin' | 'unavailable'

/**
 * The sign-in card on /admin (app/admin/page.tsx). Google first, since both
 * admin accounts are Google accounts; email through the site's own sign-in,
 * which comes back to the same page. The page decides who gets in: this card
 * is only the front door, and says in plain words why a signed-in account was
 * not let through. Styles: the .adm-signin block in app/globals.css.
 */
export default function AdminSignIn({ next, state, email, signedIn }: { next: string; state: AdminSignInState; email: string | null; signedIn: boolean }) {
  const [busy, setBusy] = useState<'google' | 'switch' | null>(null)
  const [failed, setFailed] = useState(false)

  async function google() {
    if (busy) return
    setBusy('google')
    setFailed(false)
    const supabase = createClient()
    // Signed in with another account: sign out first, so Google asks which account to use.
    if (signedIn) { try { await supabase.auth.signOut() } catch { /* carry on */ } }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(next)}`,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) { setBusy(null); setFailed(true) }
  }

  async function useAnother() {
    if (busy) return
    setBusy('switch')
    try { await createClient().auth.signOut() } catch { /* the page shows the state either way */ }
    window.location.assign(window.location.pathname + window.location.search)
  }

  return (
    <div className="adm-card adm-signin-card">
      <h1 className="adm-h1">Sign in to the admin</h1>
      <p className="adm-lead">Bookings, dispatch, drivers, prices and payouts, for MAPL Tours Jamaica admins.</p>
      {state === 'not_admin' && (
        <p className="adm-note adm-note--bad" role="alert">
          {email ? <>You are signed in as <span className="adm-signin-email">{email}</span>, which is not an admin account.</> : 'The account you are signed in with is not an admin account.'}{' '}
          Sign in with an admin account to continue.
        </p>
      )}
      {state === 'unavailable' && (
        <p className="adm-note adm-note--bad" role="alert">The admin check could not be made just now. Wait a minute, then reload this page.</p>
      )}
      {failed && <p className="adm-note adm-note--bad" role="alert">Google sign-in did not start. Try again in a moment.</p>}
      <button type="button" className="adm-btn adm-signin-google" onClick={google} aria-disabled={busy ? true : undefined} aria-busy={busy === 'google' || undefined}>
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {busy === 'google' ? 'Opening Google' : 'Continue with Google'}
      </button>
      <p className="adm-help adm-signin-alt">
        Not a Google account? <a className="adm-inline-link" href={`/login?redirect=${encodeURIComponent(next)}`}>Sign in with email</a>.
      </p>
      {signedIn && (
        <p className="adm-help adm-signin-alt">
          <button type="button" className="adm-link adm-signin-switch" onClick={useAnother} aria-disabled={busy ? true : undefined}>
            {busy === 'switch' ? 'Signing out' : 'Use another account'}
          </button>
        </p>
      )}
    </div>
  )
}
