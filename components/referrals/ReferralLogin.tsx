'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { googleProblemMessage, type GoogleSignInProblem } from '@/lib/google-sign-in'
import GoogleSignInButton from '@/components/GoogleSignInButton'

/**
 * The referral sign-in (/referrals/login). Google first, as the owner asked
 * ("when the user signs in with their gmail"); an invited address that is not
 * a Google account signs in with email instead, through the site's own
 * sign-in, which comes back here. The page itself decides who gets in
 * (lib/referrals/access): this is only the front door, so a refusal arrives
 * as ?error= and is said here in plain words.
 */
export default function ReferralLogin({ message, signedInAs }: { message: string | null; signedInAs: string | null }) {
  const [failed, setFailed] = useState<GoogleSignInProblem | null>(null)

  async function useAnother() {
    try { await createClient().auth.signOut() } catch { /* carry on */ }
    window.location.assign('/referrals/login')
  }

  return (
    <div className="ref-login">
      <div className="ref-login-card">
        <p className="ref-eyebrow">MAPL Tours Jamaica referrals</p>
        <h1 className="ref-h1" style={{ fontSize: 'clamp(1.75rem, 5vw, 2.125rem)' }}>Sign in to your referral page</h1>
        <ul className="ref-login-points">
          <li>Make your own codes for your guests.</li>
          <li>See every booking made with them, and what you earn.</li>
          <li>Get paid on the 1st of each month into your Wise account.</li>
        </ul>
        {message && <p className="ref-alert" role="alert">{message}</p>}
        {failed && <p className="ref-alert" role="alert">{googleProblemMessage(failed)}</p>}
        {/* Google's own button. A different account than the one signed in: that session goes first, so the one
            chosen in Google's window is the one the page checks. */}
        <GoogleSignInButton returnPath="/referrals" signOutFirst={!!signedInAs} onProblem={setFailed} />
        <p className="ref-login-alt">
          Use the address your invitation was sent to. Not a Google account?{' '}
          <a href="/login?redirect=%2Freferrals">Sign in with email</a>.
        </p>
        {signedInAs && (
          <p className="ref-login-alt">
            Signed in as {signedInAs}.{' '}
            <button type="button" className="ref-text-btn" onClick={useAnother}>Use another account</button>
          </p>
        )}
      </div>
    </div>
  )
}
