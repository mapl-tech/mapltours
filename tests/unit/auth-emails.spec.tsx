import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { AUTH_EMAILS, AUTH_HEAD_STYLES, FALLBACK_LINE, LINK_LIFETIME_HOURS, renderAuthEmails, type AuthEmailKind } from '@/emails/AuthEmail'

// The emails Supabase Auth sends are uploaded from supabase/templates (scripts/build-auth-emails.mts --upload), so
// the files there must be the component's current render. Rebuild and upload: npx tsx scripts/build-auth-emails.mts
// --upload. This also fails each January, when the footer's year moves on.
const DIR = path.resolve(process.cwd(), 'supabase/templates')
const KINDS = Object.keys(AUTH_EMAILS) as AuthEmailKind[]

describe('Supabase Auth emails', () => {
  it('the files Supabase is given are the current render', async () => {
    const fresh = await renderAuthEmails()
    for (const kind of KINDS) expect(fs.readFileSync(path.join(DIR, `${kind}.html`), 'utf8'), kind).toBe(fresh[kind].html)
    const subjects = JSON.parse(fs.readFileSync(path.join(DIR, 'subjects.json'), 'utf8'))
    expect(subjects).toEqual(Object.fromEntries(KINDS.map((k) => [k, AUTH_EMAILS[k].subject])))
    // The upload holds Supabase's link lifetime to what the emails say.
    expect(JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8'))).toEqual({ linkLifetimeSeconds: LINK_LIFETIME_HOURS * 3600 })
  })

  it('says what the site does: the same browser (PKCE), once, and the lifetime the upload checks', async () => {
    const fresh = await renderAuthEmails()
    for (const kind of KINDS) {
      expect(AUTH_EMAILS[kind].helper, kind).toMatch(/browser/)
      expect(AUTH_EMAILS[kind].helper, kind).toContain(`It works once, within ${LINK_LIFETIME_HOURS} hour`)
      expect(fresh[kind].html, kind).toContain(AUTH_EMAILS[kind].helper)
      expect(fresh[kind].html, kind).toContain('our sign-in service, to mapltours.com')
    }
    expect(FALLBACK_LINE).toContain('Supabase, our sign-in service')
  })

  it('the button is a real control: 16px text, 48px tall, hover and keyboard focus in the head', async () => {
    const fresh = await renderAuthEmails()
    for (const kind of KINDS) {
      const html = fresh[kind].html
      expect(html, kind).toMatch(/class="mapl-cta-block mapl-auth-cta"/)
      expect(html, kind).toMatch(/font-size:16px/)
      expect(html, kind).toContain('.mapl-auth-cta:focus-visible')
      expect(html, kind).toContain('.mapl-auth-link:focus-visible')
    }
    expect(AUTH_HEAD_STYLES).toContain(':hover')
  })

  it('holds no NUL character: Supabase stores templates in Postgres, which refuses it', async () => {
    const fresh = await renderAuthEmails()
    for (const kind of KINDS) expect(fresh[kind].html.includes('\u0000'), kind).toBe(false)
  })

  it('the button and the fallback both carry the link Supabase fills in, and the address is named', async () => {
    const fresh = await renderAuthEmails()
    for (const kind of KINDS) {
      const html = fresh[kind].html
      expect(html.match(/href="\{\{ \.ConfirmationURL \}\}"/g)?.length, kind).toBe(2)
      expect(html, kind).toContain('{{ .Email }}')
      // Never another Go field: Supabase rejects a template that names one it does not have.
      expect(Array.from(html.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g), (m) => m[1]).every((f) => f === '.ConfirmationURL' || f === '.Email'), kind).toBe(true)
    }
  })

  it('points at the live site and its inbox, whatever the machine rendering it has in its environment', async () => {
    const saved = process.env.NEXT_PUBLIC_SITE_URL
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
    try {
      const fresh = await renderAuthEmails()
      for (const kind of KINDS) {
        expect(fresh[kind].html, kind).toContain('https://mapltours.com/mapl-logo-email-plate.png')
        expect(fresh[kind].html, kind).toContain('mailto:contact@mapltours.com')
        expect(fresh[kind].html, kind).not.toContain('localhost')
      }
      expect(process.env.NEXT_PUBLIC_SITE_URL).toBe('http://localhost:3000')
    } finally {
      if (saved === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
      else process.env.NEXT_PUBLIC_SITE_URL = saved
    }
  })

  it('words follow the house rules: the brand in full, no em dash, no typed arrow', async () => {
    const fresh = await renderAuthEmails()
    for (const kind of KINDS) {
      const c = AUTH_EMAILS[kind]
      expect(c.subject, kind).toContain('MAPL Tours Jamaica')
      for (const text of [fresh[kind].html, ...Object.values(c)]) {
        expect(text, kind).not.toMatch(/—|→/)
        expect(text.replace(/MAPL Tours Jamaica/g, ''), kind).not.toMatch(/MAPL Tours/)
      }
    }
  })
})
