import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import Image, { contentType, size } from '../../app/opengraph-image'

/** A JPEG's width and height, read from its frame header. */
function jpegSize(b: Buffer): { width: number; height: number } {
  for (let i = 2; i < b.length - 9; i += 2 + b.readUInt16BE(i + 2)) {
    const marker = b[i + 1]
    if (marker >= 0xc0 && marker <= 0xc3) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) }
  }
  throw new Error('No frame header in the card')
}

const card = readFileSync(join(process.cwd(), 'app', 'share-card.jpg'))

describe('the site share card', () => {
  it('is the size every platform shows large', () => {
    expect(jpegSize(card)).toEqual({ width: 1200, height: 630 })
    expect(size).toEqual({ width: 1200, height: 630 })
  })

  it('stays under the 300 KB WhatsApp allows for a large preview', () => {
    expect(card.length).toBeLessThan(300 * 1024)
  })

  it('is what /opengraph-image serves, as a JPEG', async () => {
    const res = Image()
    expect(res.headers.get('Content-Type')).toBe(contentType)
    expect(contentType).toBe('image/jpeg')
    expect(Buffer.from(await res.arrayBuffer()).equals(card)).toBe(true)
  })
})
