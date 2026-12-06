/**
 * Renders the emails Supabase Auth sends (emails/AuthEmail.tsx) into supabase/templates and, with --upload, puts
 * them and their subjects on this site's Supabase project:
 *
 *   npx tsx scripts/build-auth-emails.mts            # render only
 *   npx tsx scripts/build-auth-emails.mts --upload   # render, upload, read back
 *
 * The upload reads SUPABASE_ACCESS_TOKEN and NEXT_PUBLIC_SUPABASE_URL from .env.local, refuses a project without its
 * own mail server (Supabase takes custom emails only then), and checks that Supabase saved each email exactly as
 * built. It prints no token. tests/unit/auth-emails.spec.tsx fails while the files are older than the component,
 * and each January, when the footer's year moves on.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'

// The root tsconfig keeps JSX for Next ("preserve"), so tsx compiles the email templates to React.createElement
// with React taken from the global scope (the templates, like every email here, do not import it). The test
// renders through Vitest's own transform and must match these files to the byte.
;(globalThis as unknown as { React: typeof React }).React = React
const { renderAuthEmails, LINK_LIFETIME_HOURS } = await import('../emails/AuthEmail')

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIR = path.join(ROOT, 'supabase/templates')
fs.mkdirSync(DIR, { recursive: true })
const out = await renderAuthEmails()
for (const [kind, { html }] of Object.entries(out)) fs.writeFileSync(path.join(DIR, `${kind}.html`), html)
const subjects = Object.fromEntries(Object.entries(out).map(([kind, { subject }]) => [kind, subject]))
fs.writeFileSync(path.join(DIR, 'subjects.json'), `${JSON.stringify(subjects, null, 2)}\n`)
// What the emails say about a link's life, for the upload to hold Supabase to.
fs.writeFileSync(path.join(DIR, 'meta.json'), `${JSON.stringify({ linkLifetimeSeconds: LINK_LIFETIME_HOURS * 3600 }, null, 2)}\n`)
console.log(`Wrote ${Object.keys(out).length} auth emails to supabase/templates`)

if (process.argv.includes('--upload')) {
  const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split('\n')
    .map((l) => /^([A-Z0-9_]+)=(.*)$/.exec(l.trim())).filter((m): m is RegExpExecArray => !!m).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]))
  const token = env.SUPABASE_ACCESS_TOKEN
  const ref = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split('.')[0]
  if (!token || !ref) throw new Error('SUPABASE_ACCESS_TOKEN and NEXT_PUBLIC_SUPABASE_URL are needed in .env.local')
  const api = async (method: string, body?: unknown) => {
    const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
      method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    if (!res.ok) throw new Error(`${method} config/auth: HTTP ${res.status}: ${text.slice(0, 300)}`)
    return JSON.parse(text) as Record<string, unknown>
  }
  const current = await api('GET')
  if (!current.smtp_host) throw new Error('This project has no mail server, and Supabase takes custom emails only from one. Nothing uploaded.')
  if (current.mailer_otp_exp !== LINK_LIFETIME_HOURS * 3600) {
    throw new Error(`The emails say a link works for ${LINK_LIFETIME_HOURS} hour(s), but Supabase's mailer_otp_exp is ${String(current.mailer_otp_exp)} seconds. Change one to match. Nothing uploaded.`)
  }
  const fields: Record<string, string> = {}
  for (const [kind, { subject, html }] of Object.entries(out)) {
    fields[`mailer_subjects_${kind}`] = subject
    fields[`mailer_templates_${kind}_content`] = html
  }
  await api('PATCH', fields)
  const now = await api('GET')
  const unsaved = Object.entries(fields).filter(([k, v]) => now[k] !== v).map(([k]) => k)
  if (unsaved.length) throw new Error(`Supabase did not keep: ${unsaved.join(', ')}`)
  console.log(`Uploaded ${Object.keys(out).length} auth emails and their subjects; read back as built`)
}
