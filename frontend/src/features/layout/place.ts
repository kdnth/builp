/** Which part of the site a page belongs to, which decides its colors. */
export type Place = 'shelf' | 'lesson' | 'making'

export function placeOf(pathname: string): Place {
  if (/^\/courses\/[^/]+\/units\//.test(pathname)) return 'lesson'
  if (/^\/courses\/generate\/[^/]+/.test(pathname)) return 'making'
  return 'shelf'
}
