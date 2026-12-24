import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { toolsOrNothing } from '@/lib/webmcp-ready'

/**
 * Since the origin trial (next.config.mjs) every Chrome from 149 to 166 downloads the WebMCP tools' code a second after
 * load, not only agents. Refused on the live site (Dec 24 2026), the failure reached the root's error boundary and the
 * page being read turned into "Something broke on our end".
 */
describe('a failed download of the WebMCP tools never takes the page down', () => {
  test('it draws nothing', async () => {
    const mod = await toolsOrNothing(() => Promise.reject(new Error('ChunkLoadError: Loading chunk 4040 failed.')))
    expect((mod as { default: () => unknown }).default()).toBeNull()
  })

  test('a good download is handed on as it came', async () => {
    const real = { default: () => null }
    expect(await toolsOrNothing(() => Promise.resolve(real))).toBe(real)
  })

  test('wired in: LayoutShell loads WebMcpTools through it', () => {
    expect(readFileSync(join(process.cwd(), 'components/LayoutShell.tsx'), 'utf8')).toContain(
      "const WebMcpTools = dynamic(() => toolsOrNothing(() => import('./WebMcpTools')), { ssr: false })",
    )
  })
})
