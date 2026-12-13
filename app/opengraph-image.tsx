import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// The site's share card (Open Graph and X), served at /opengraph-image and
// built once at build time. The picture is app/share-card.jpg, drawn by
// scripts/build-share-card.mjs, and kept under 300 KB so WhatsApp shows it
// large (tests/unit/share-card.spec.ts).
//
// Card version 2026-12-13. Bump it when the picture changes: Next's cache
// token is a hash of this file, so without an edit here chat apps keep
// showing the old card. Bump the ?v= too on the pages that name
// /opengraph-image themselves (blog, partner, connect, giveaway).

export const alt =
  'Discover Jamaica beyond the resort. MAPL Tours Jamaica: private transfers and tours, beside painted fishing boats on clear blue water.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/jpeg'

export default function Image(): Response {
  const card = readFileSync(join(process.cwd(), 'app', 'share-card.jpg'))
  return new Response(new Uint8Array(card), { headers: { 'Content-Type': contentType } })
}
