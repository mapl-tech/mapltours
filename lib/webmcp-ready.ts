/**
 * Getting this site's WebMCP tools onto the page without putting the page at risk.
 *
 * components/LayoutShell mounts components/WebMcpTools a second after the load event, in browsers that have
 * `document.modelContext`, and only then downloads its code (the rate card and the catalogue, kept off the page's
 * first load). Since the site joined Chrome's WebMCP origin trial (next.config.mjs, Dec 24 2026), that is every
 * Chrome from 149 to 166, not only agents.
 */

/** What stands in for the tools when their code cannot be downloaded: nothing. */
function NoTools(): null {
  return null
}

/**
 * Loads the tools' code for LayoutShell's next/dynamic. A download that fails (a phone losing its signal, a deploy
 * replacing the file) means no tools on this page. Thrown, the failure reached the root's error boundary, and the page
 * the visitor was reading turned into "Something broke on our end" (Dec 24 2026, on the live site with the file
 * refused).
 */
export function toolsOrNothing<M>(load: () => Promise<M>): Promise<M | { default: typeof NoTools }> {
  return load().catch(() => ({ default: NoTools }))
}
