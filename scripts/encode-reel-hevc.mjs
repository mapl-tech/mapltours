#!/usr/bin/env node
/**
 * Writes the HEVC twin of every catalogue phone clip:
 * public/media/video/m/<id>.mp4 -> public/media/video/m/<id>.hevc.mp4
 *
 * The reel (components/ExperienceDetail.tsx) and the home rail
 * (components/MobileShort.tsx) serve the HEVC file first and fall back to the
 * H.264 one (lib/experiences mobileHevcVideo). Same 720x1280 frame at about
 * half the bytes: libx265 CRF 26 capped at 1.3 Mbps, tagged hvc1 so Safari
 * plays it, moov atom first so playback starts before the download ends, no
 * audio (the phone clips have none). At the same 1.3 Mbps, H.264 showed
 * visible blocking on falling water; HEVC held the look of the 2.5 Mbps
 * original (compared frame by frame, Oct 2 2026).
 *
 * The clips are read from lib/experiences.ts, so a new catalogue video is
 * picked up by running this again:
 *
 *   FFMPEG=/path/to/ffmpeg node scripts/encode-reel-hevc.mjs [--force]
 *
 * Skips a clip whose .hevc.mp4 is already newer than its source unless --force.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const dir = path.join(root, 'public/media/video/m')
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
const force = process.argv.includes('--force')
// ONLY=<id>[,<id>] limits a run to those clips.
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null

// A clip already encoded lean (one H.264 source runs at ~1.07 Mbps) can come
// out of CRF 26 LARGER than its source. The twin has to be smaller, because
// the rail serves it to every browser that can play HEVC: step the quality
// target down until it is at least 10% smaller than the H.264 file.
const CRF_STEPS = [26, 29, 32]

// A clip the lean default spoils gets its own quality: falling water and
// leaves break up at 1.3 Mbps (owner, Dec 17 2026, of the Dunn's River
// video: "make sure the quality is good").
const QUALITY = { 'dunns-river-falls-climb-v3': { crf: 24, maxrate: 2600 }, 'river-tubing-ocho-rios': { crf: 26, maxrate: 2200 }, 'nine-mile-tour-v2': { crf: 25, maxrate: 2200 }, 'tubing-kayak-combo': { crf: 26, maxrate: 2200 }, 'parasailing-open-sea': { crf: 25, maxrate: 1800 },
  // The Topaz Starlight clips (Dec 25 2026) keep the CRF their old twins had. A
  // cleaner source makes a smaller H.264 file, so the 10%-smaller steps would
  // have dropped them to CRF 29 and thrown the new sharpness away. The lagoon
  // is one step lighter: at 26 its twin was only 9.6% smaller than its H.264.
  '38230652-v2': { crf: 26, maxrate: 1300 }, 'luminous-lagoon-v2': { crf: 27, maxrate: 1300 }, 'ricks-cafe-cliff-diving-v2': { crf: 26, maxrate: 1300 }, '27952003-v2': { crf: 26, maxrate: 1300 }, '38902703-v2': { crf: 26, maxrate: 1300 } }

function encode(src, out, crf, maxrate = 1300) {
  return spawnSync(ffmpeg, [
    '-y', '-v', 'error', '-i', src,
    '-c:v', 'libx265', '-preset', 'slow', '-crf', String(crf),
    '-x265-params', `vbv-maxrate=${maxrate}:vbv-bufsize=${maxrate * 2}:log-level=error`,
    '-tag:v', 'hvc1', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', '-an', out,
  ], { stdio: 'inherit' })
}

const catalogue = readFileSync(path.join(root, 'lib/experiences.ts'), 'utf8')
const ids = [...new Set([...catalogue.matchAll(/'\/media\/video\/([A-Za-z0-9_-]+)\.mp4'/g)].map((m) => m[1]))]
if (!ids.length) {
  console.error('No catalogue videos found in lib/experiences.ts')
  process.exit(1)
}

let failed = 0
for (const id of ids) {
  if (only && !only.has(id)) continue
  const src = path.join(dir, `${id}.mp4`)
  const out = path.join(dir, `${id}.hevc.mp4`)
  if (!existsSync(src)) {
    console.error(`missing phone clip: ${src}`)
    failed++
    continue
  }
  if (!force && existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) {
    console.log(`skip ${id} (up to date)`)
    continue
  }
  let ok = false
  let crfUsed = null
  const own = QUALITY[id]
  for (const crf of own ? [own.crf] : CRF_STEPS) {
    if (encode(src, out, crf, own?.maxrate).status !== 0) break
    crfUsed = crf
    if (statSync(out).size <= statSync(src).size * 0.9) {
      ok = true
      break
    }
  }
  if (!ok) {
    console.error(`failed: ${id} (${crfUsed === null ? 'ffmpeg error' : 'never 10% smaller than its H.264 source'})`)
    failed++
    continue
  }
  const mb = (f) => (statSync(f).size / 1048576).toFixed(2)
  console.log(`${id}: ${mb(src)} MB -> ${mb(out)} MB (crf ${crfUsed})`)
}
process.exit(failed ? 1 : 0)
