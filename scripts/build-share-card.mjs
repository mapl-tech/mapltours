// Draws the site's share card (app/share-card.jpg, served by app/opengraph-image.tsx).
//
//   node scripts/build-share-card.mjs
//
// Owner, Dec 13 2026: a card like the Dominican site's, branded for this site, with no prices. The words are the home
// page's own headline and line. The photo is fishing boats in Port Antonio ("Wooden Boats on the Beach" by Demar
// Cratic, pexels.com/photo/11820459, free to use); the boat lettering reads "Port Antonio". After redrawing, bump the
// card version in app/opengraph-image.tsx, or chat apps keep showing the old picture.
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const OUT = join(ROOT, 'app', 'share-card.jpg')
const PHOTO = 'https://images.pexels.com/photos/11820459/pexels-photo-11820459.jpeg?auto=compress&cs=tinysrgb&w=1600'
/** WhatsApp shows a link's large preview only for an image under 300 KB. */
const MAX_BYTES = 300 * 1024

const dataUri = (type, buf) => `data:${type};base64,${buf.toString('base64')}`
const photoRes = await fetch(PHOTO)
if (!photoRes.ok) throw new Error(`The photo did not download (${photoRes.status})`)
const photo = dataUri('image/jpeg', Buffer.from(await photoRes.arrayBuffer()))
const logo = dataUri('image/svg+xml', readFileSync(join(ROOT, 'public', 'mapl-logo-dark.svg')))

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@14,500;14,700;14,800&display=block" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden}
body{font-family:'DM Sans';display:flex;background:#111110;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.panel{width:570px;height:630px;padding:48px 48px 48px 56px;display:flex;flex-direction:column;
  background:radial-gradient(120% 90% at 0% 0%,rgba(214,187,99,.10) 0%,rgba(214,187,99,0) 55%),linear-gradient(165deg,#191815 0%,#111110 55%,#0b0b0a 100%)}
.lines{display:flex;gap:6px}
.lines i{display:block;height:6px;border-radius:3px;background:#D6BB63}
h1{color:#fff;font-weight:700;font-size:54px;line-height:1.04;letter-spacing:-.035em;margin-top:32px}
.jm{display:block;font-size:124px;line-height:.98;font-weight:800;letter-spacing:-.045em;margin:2px 0 6px -4px;
  background:linear-gradient(105deg,#16C267 0%,#1FCB72 22%,#FED100 50%,#FFDE59 62%,#1CC46C 88%,#16C267 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.lede{color:#DEDBD4;font-weight:500;font-size:27px;line-height:1.38;margin-top:24px;max-width:466px}
.sig{margin-top:auto;display:flex;align-items:center;gap:18px;white-space:nowrap}
.sig img{height:68px;width:auto}
.host{color:#fff;font-weight:700;font-size:26px;line-height:1.2}
.towns{color:#C2BEB5;font-weight:500;font-size:19px;line-height:1.3;margin-top:4px}
.rule{width:3px;height:630px;background:linear-gradient(180deg,#E9D59C 0%,#C9A94E 45%,#8C6B30 100%)}
.photo{width:627px;height:630px;background:url(${photo}) 50% 22%/cover;filter:brightness(1.05) saturate(1.04)}
</style></head><body>
<div class="panel">
  <div class="lines"><i style="width:44px"></i><i style="width:16px;opacity:.7"></i><i style="width:6px;opacity:.45"></i></div>
  <h1>Discover<span class="jm">Jamaica</span>beyond the resort.</h1>
  <p class="lede">Private transfers and tours, run by the people who know Jamaica best.</p>
  <div class="sig"><img src="${logo}" alt=""><div><div class="host">mapltours.com</div><div class="towns">Montego Bay &middot; Negril &middot; Ocho Rios</div></div></div>
</div>
<div class="rule"></div>
<div class="photo"></div>
</body></html>`

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'networkidle' })
  const problem = await page.evaluate(async () => {
    await Promise.all(['500', '700', '800'].map((w) => document.fonts.load(`${w} 20px "DM Sans"`)))
    await Promise.all([...document.images].map((i) => i.decode()))
    const missing = ['500', '700', '800'].filter((w) => !document.fonts.check(`${w} 20px "DM Sans"`) || ![...document.fonts].some((f) => f.weight === w && f.status === 'loaded'))
    if (missing.length) return `DM Sans ${missing.join(', ')} did not load`
    const lede = document.querySelector('.lede')
    if (lede.getBoundingClientRect().height > parseFloat(getComputedStyle(lede).lineHeight) * 2.5) return 'The line under the headline runs to a third line'
    const cut = [...document.querySelectorAll('.panel *')].find((e) => { const r = e.getBoundingClientRect(); return r.right > 546 || r.bottom > 590 })
    return cut ? `"${cut.textContent.trim().slice(0, 40)}" runs past the panel` : null
  })
  if (problem) throw new Error(problem)
  const jpg = await page.screenshot({ type: 'jpeg', quality: 90 })
  if (jpg.length > MAX_BYTES) throw new Error(`The card is ${Math.round(jpg.length / 1024)} KB, over ${MAX_BYTES / 1024} KB`)
  writeFileSync(OUT, jpg)
  console.log(`app/share-card.jpg written, ${Math.round(jpg.length / 1024)} KB`)
} finally {
  await browser.close()
}
