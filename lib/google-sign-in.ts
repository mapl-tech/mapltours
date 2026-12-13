/**
 * "Continue with Google" for every sign-in on the site: the guest login, the admin, the driver portal, the referral
 * page and the referral payout re-check (components/GoogleSignInButton renders it).
 *
 * Since Dec 12 2026 the button is Google's own (Google Identity Services), on mapltours.com: Google hands the page a
 * signed ID token and the page hands it to Supabase (signInWithIdToken). The browser never leaves for Supabase's
 * address, so Google's window reads "to continue to mapltours.com". With the old redirect sign-in it read the
 * database project's own address, eybeezhvuokziyczkkkl.supabase.co (owner: "this needs to be the site domain here",
 * done the way MAPL Tours Dominican Republic does it). Never sign in with signInWithOAuth again: that brings it back.
 *
 * A nonce ties each token to this page: Google gets its SHA-256 (hex), Supabase the raw value, and Supabase refuses a
 * token whose nonce does not hash to it.
 */

/**
 * The site's Google web client, the same one Supabase holds for Google, so Supabase accepts its tokens and every
 * guest keeps the account they had. Public: it was always in the address of Google's page. Google draws the button
 * only on an address listed for this client (https://mapltours.com; www.mapltours.com forwards to it).
 */
export const GOOGLE_SIGN_IN_CLIENT_ID = '838817693319-t61f74iudmdn3n8ngb46e20bc5jo44t8.apps.googleusercontent.com'

/** Google's script did not load, so there is no button to press. */
export const GOOGLE_UNAVAILABLE_MESSAGE = 'Google sign-in did not load. Reload the page to try again.'

/** Google answered but the sign-in did not complete. */
export const GOOGLE_FAILED_MESSAGE = 'Google sign-in did not finish. Try again in a moment.'

export type GoogleSignInProblem = 'unavailable' | 'failed'

export const googleProblemMessage = (problem: GoogleSignInProblem): string =>
  problem === 'unavailable' ? GOOGLE_UNAVAILABLE_MESSAGE : GOOGLE_FAILED_MESSAGE

/** A fresh nonce: `raw` for Supabase, `hashed` (SHA-256, hex) for Google. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const raw = btoa(String.fromCharCode(...Array.from(bytes)))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return { raw, hashed }
}

/** The part of Google Identity Services the button uses. */
export type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (config: Record<string, unknown>) => void
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
    }
  }
}

export const GOOGLE_IDENTITY_SRC = 'https://accounts.google.com/gsi/client'

let loading: Promise<GoogleIdentity> | null = null

/** Google's script, loaded once per page, on the first button that needs it. A failed load can be tried again. */
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const w = window as unknown as { google?: GoogleIdentity }
  if (w.google?.accounts?.id) return Promise.resolve(w.google)
  if (loading) return loading
  loading = new Promise<GoogleIdentity>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = GOOGLE_IDENTITY_SRC
    s.async = true
    const fail = (why: string) => { loading = null; s.remove(); reject(new Error(why)) }
    s.onload = () => (w.google?.accounts?.id ? resolve(w.google) : fail('Google sign-in script loaded without its API'))
    s.onerror = () => fail('Google sign-in script did not load')
    document.head.appendChild(s)
  })
  return loading
}
