/** Where a reader is and what they've written, kept in the browser. Phones
 * drop a page they put in the background, and that used to lose both. */

const PREFIX = 'builp-reading'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Private browsing or full storage. It lasts until the page closes.
  }
}

/** One reader's copy of one course. People share devices, and two copies of
 * a course can share lesson ids. */
export function readerKey(userId: string | undefined, courseId: string) {
  return `${PREFIX}:${userId ?? ''}:${courseId}`
}

export interface LessonPlace {
  page: number
  /** Ids of the practices finished so far. */
  done: string[]
}

export function loadPlace(key: string, pageIds: string[]): LessonPlace {
  const start = { page: 0, done: [] }
  const stored = read(key)
  if (!stored) return start
  try {
    // By id, because the author may have moved or removed a page.
    const { pageId, done } = JSON.parse(stored) as {
      pageId: string
      done: string[]
    }
    return {
      page: Math.max(pageIds.indexOf(pageId), 0),
      done: done.filter((id) => pageIds.includes(id)),
    }
  } catch {
    return start
  }
}

/** Pass null once the lesson is finished: it opens at the start next time. */
export function savePlace(
  key: string,
  place: { pageId: string; done: string[] } | null,
) {
  write(key, place && JSON.stringify(place))
}

export const loadDraft = read
export const saveDraft = write
