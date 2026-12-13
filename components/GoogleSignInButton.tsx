'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { GOOGLE_SIGN_IN_CLIENT_ID, loadGoogleIdentity, makeNonce, type GoogleSignInProblem } from '@/lib/google-sign-in'

/**
 * Google's own "Continue with Google" button, for every Google sign-in on the site (lib/google-sign-in says why it is
 * Google's and not ours). Google draws it in its own frame, in the browser's language. The ID token it returns goes to
 * Supabase with the nonce (signInWithIdToken), and the page then goes on to `returnPath`, a path on this site that the
 * caller has already checked.
 *
 * `signOutFirst`: drop the session already here before taking the new one (the admin and referral pages, where the
 * account signed in is the wrong one, or too old to change where money goes).
 */
export default function GoogleSignInButton({ returnPath, onProblem, signOutFirst = false }: {
  returnPath: string
  onProblem: (problem: GoogleSignInProblem) => void
  signOutFirst?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  // The callback Google keeps outlives renders: it reads the props through this.
  const latest = useRef({ returnPath, onProblem, signOutFirst })
  latest.current = { returnPath, onProblem, signOutFirst }

  useEffect(() => {
    let gone = false
    ;(async () => {
      let google, nonce
      try {
        google = await loadGoogleIdentity()
        nonce = await makeNonce()
      } catch {
        if (!gone) latest.current.onProblem('unavailable')
        return
      }
      const el = box.current
      if (gone || !el) return
      google.accounts.id.initialize({
        client_id: GOOGLE_SIGN_IN_CLIENT_ID,
        nonce: nonce.hashed,
        ux_mode: 'popup',
        auto_select: false,
        context: 'signin',
        callback: async ({ credential }: { credential?: string }) => {
          if (!credential) { latest.current.onProblem('failed'); return }
          setBusy(true)
          try {
            const supabase = createClient()
            if (latest.current.signOutFirst) { try { await supabase.auth.signOut() } catch { /* carry on */ } }
            const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: credential, nonce: nonce.raw })
            if (error) throw error
            window.location.assign(latest.current.returnPath)
          } catch {
            setBusy(false)
            latest.current.onProblem('failed')
          }
        },
      })
      // Google draws 200 to 400px wide: the card's own width, within that.
      const width = Math.round(Math.min(400, Math.max(200, el.getBoundingClientRect().width || 320)))
      google.accounts.id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'center', width })
    })()
    return () => { gone = true }
  }, [])

  return (
    <div className="g-signin">
      <div ref={box} className="g-signin-button" />
      {busy && <p className="g-signin-status" role="status">Signing you in</p>}
    </div>
  )
}
