import type { Cover } from '../types/cover.ts'
import { normalizeApiBaseUrl } from './apiBaseUrl.ts'
import { LINK_CARD_SIZE, linkCardPath } from './linkCard.ts'

/** Apps that show a preview of a link read the page without running it, so
 * what they show has to be in the HTML. This runs in a Netlify edge function
 * (netlify/edge-functions/course-preview.ts). */

/** People wait for this too, so a slow API costs the preview, not the page. */
const TIMEOUT_MS = 2000

interface PreviewCourse {
  title: string
  author?: { name: string } | null
  units: { lessons: unknown[] }[]
  cover: Cover
  visibility?: 'public' | 'link'
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function previewTags(course: PreviewCourse, pageUrl: URL): string {
  const lessons = course.units.reduce(
    (count, unit) => count + unit.lessons.length,
    0,
  )
  const by = course.author ? ` by ${course.author.name}` : ''
  const description = `A free course${by} with ${lessons} lesson${lessons === 1 ? '' : 's'}.`
  const tags = [
    ['property', 'og:site_name', 'builp'],
    ['property', 'og:type', 'website'],
    ['property', 'og:title', course.title],
    ['property', 'og:description', description],
    // No og:url: apps would look the preview up by it, and lose the version
    // that keeps a shared link current (linkVersion in helpers/shareCourse.ts).
    ['property', 'og:image', pageUrl.origin + linkCardPath(course.cover)],
    ['property', 'og:image:width', String(LINK_CARD_SIZE.width)],
    ['property', 'og:image:height', String(LINK_CARD_SIZE.height)],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'description', description],
    // Found by its link and nowhere else, so not in a search engine either.
    ...(course.visibility === 'link' ? [['name', 'robots', 'noindex']] : []),
  ]
  return tags
    .map(([key, name, value]) => {
      return `<meta ${key}="${name}" content="${escapeHtml(value)}" />`
    })
    .join('\n')
}

async function loadTags(
  pageUrl: URL,
  apiUrl: string | undefined,
): Promise<string | null> {
  const base = normalizeApiBaseUrl(apiUrl ?? '')
  if (!base) return null
  try {
    // Still encoded, so it stays one segment of the API's path.
    const id = pageUrl.pathname.split('/')[2]
    const response = await fetch(`${base}/api/courses/${id}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return null
    return previewTags((await response.json()) as PreviewCourse, pageUrl)
  } catch (err) {
    console.error('No preview for this course.', err)
    return null
  }
}

/** The page as it was, plus a preview when there is one to add. */
export async function addCoursePreview(
  request: Request,
  loadPage: () => Promise<Response>,
  apiUrl: string | undefined,
): Promise<Response> {
  const [page, tags] = await Promise.all([
    loadPage(),
    loadTags(new URL(request.url), apiUrl),
  ])
  const isHtml = page.headers.get('content-type')?.includes('text/html')
  if (!tags || page.status !== 200 || !isHtml) return page

  const html = await page.text()
  const headers = new Headers(page.headers)
  // These describe the page before the change.
  headers.delete('content-length')
  headers.delete('etag')
  // A function, because "$" in a title means something in a plain string.
  return new Response(
    html.replace('</head>', () => `${tags}\n</head>`),
    { status: page.status, headers },
  )
}
