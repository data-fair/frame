export function getPathDirectory (path: string) {
  if (path.endsWith('/')) return path
  if (path === '') return '/'
  return path.slice(0, path.lastIndexOf('/') + 1)
}

export function getPathWithTrailingSlash (path: string) {
  if (path.endsWith('/')) return path
  return path + '/'
}

export function getUrlRelativePath (srcUrl: URL, currentUrl: URL) {
  if (currentUrl.origin !== srcUrl.origin) return currentUrl.href
  if (getPathWithTrailingSlash(currentUrl.pathname) === getPathWithTrailingSlash(srcUrl.pathname)) return ''
  const srcDirectory = getPathDirectory(srcUrl.pathname)
  if (!currentUrl.pathname.startsWith(srcDirectory)) return currentUrl.pathname
  return currentUrl.pathname.replace(srcDirectory, '')
}

// a URL that can be navigated to or used as a link without running code (no javascript:, data:...)
export function isHttpUrl (value: unknown, base?: string): value is string {
  if (typeof value !== 'string') return false
  try {
    return ['http:', 'https:'].includes(new URL(value, base).protocol)
  } catch {
    return false
  }
}

// Same page in the same state, however the query is written. The parent and the child build their URLs separately and
// rarely write them the same way: vue-router leaves ":" and "," as they are when URLSearchParams encodes them, and the
// order of the params depends on which one was added last.
//
// Comparing the hrefs as strings is not only a useless message, it can loop forever:
//   1. the parent page goes from A to B: its own params change first, the src attribute that derives from them follows
//   2. the change of params calls updateSrc() while src is still A: the child is already on A, but written differently,
//      so A is sent again, then B right after
//   3. the child navigates to A, reports it, then navigates to B
//   4. when "A" is received src is already B: it looks like a navigation made by the child, it is synced in the params
//      of the parent and sent back to the child, while the report of B undoes it, and so on
export function isSameUrl (a: string, b: string) {
  return a === b || normalizeUrl(a) === normalizeUrl(b)
}

function normalizeUrl (href: string) {
  const url = new URL(href)
  // sort() also rewrites the whole query with a single encoding, and keeps the order of the values of a repeated param
  url.searchParams.sort()
  return url.href
}
