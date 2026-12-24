import type { ShelfBook } from '../../lib/api'

export type ShelfView = 'spines' | 'covers'

/** With fewer books than this, covers fill the shelf better than spines. */
export const SPINES_FROM = 8

const GAP = 3
const THINNEST = 28
// The cover, its buttons, and the space around them. See Spines.module.css.
const PULLED_OUT = 450

export function spineWidth(lessons: number): number {
  return Math.round(Math.min(110, 40 + lessons * 2.1))
}

/** A little uneven, like real books, and the same on every visit. */
export function spineHeight(id: string): number {
  let sum = 0
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 997
  return 282 + (sum % 5) * 7
}

export function spineTitleSize(title: string): number {
  return title.length <= 23 ? 20 : title.length <= 30 ? 16 : 14
}

/** Splits books into shelves. Every shelf has room for one of its books to be
 * pulled out while the others squeeze together, so nothing jumps to another
 * shelf when that happens. */
export function packShelves<T>(
  books: T[],
  available: number,
  widthOf: (book: T) => number,
): T[][] {
  const most = Math.max(
    1,
    Math.floor((available - PULLED_OUT + THINNEST) / (THINNEST + GAP)),
  )
  const shelves: T[][] = []
  let used = Infinity
  for (const book of books) {
    const width = widthOf(book) + GAP
    if (
      used + width > available + GAP ||
      shelves[shelves.length - 1].length >= most
    ) {
      shelves.push([])
      used = 0
    }
    shelves[shelves.length - 1].push(book)
    used += width
  }
  return shelves
}

function newest(a: ShelfBook, b: ShelfBook) {
  return Date.parse(b.last_read_at ?? '') - Date.parse(a.last_read_at ?? '')
}

export interface ArrangedShelf {
  /** The one they read last, or the newest when they haven't read any. */
  recent: ShelfBook | null
  /** Favorites, in the order they were put out. Never repeats `recent`. */
  display: ShelfBook[]
  rest: ShelfBook[]
  /** How many more they can put on display. */
  room: number
}

export function arrangeShelf(books: ShelfBook[], limit: number): ArrangedShelf {
  const read = books.filter((book) => book.last_read_at)
  const recent = read.length ? [...read].sort(newest)[0] : (books[0] ?? null)
  const favorites = books.filter((book) => book.displayed_at)
  return {
    recent,
    display: favorites
      .filter((book) => book !== recent)
      .sort(
        (a, b) =>
          Date.parse(a.displayed_at ?? '') - Date.parse(b.displayed_at ?? ''),
      ),
    rest: books.filter((book) => book !== recent && !book.displayed_at),
    room: Math.max(0, limit - favorites.length),
  }
}

export function matchesFilter(
  book: Pick<ShelfBook, 'title' | 'tags' | 'course_type'>,
  filter: { q: string; tag: string | null; courseType: string },
): boolean {
  const q = filter.q.trim().toLocaleLowerCase()
  return (
    (!q || book.title.toLocaleLowerCase().includes(q)) &&
    (!filter.tag || book.tags.includes(filter.tag)) &&
    (filter.courseType === 'all' || book.course_type === filter.courseType)
  )
}

export function progressText(
  book: Pick<ShelfBook, 'completed_count' | 'lesson_count'>,
): string {
  const { completed_count: done, lesson_count: total } = book
  if (total > 0 && done >= total) return 'Finished'
  if (done === 0) return 'Not started'
  return `${done} of ${total} lessons`
}

export function readAction(
  book: Pick<ShelfBook, 'completed_count' | 'lesson_count'>,
): string {
  if (book.lesson_count > 0 && book.completed_count >= book.lesson_count)
    return 'Read it again'
  return book.completed_count > 0 ? 'Keep reading' : 'Start reading'
}

/** Straight to their lesson, or to the contents when there is no next one. */
export function readPath(book: Pick<ShelfBook, 'id' | 'next_lesson'>): string {
  return book.next_lesson
    ? `/courses/${book.id}/units/${encodeURIComponent(book.next_lesson.unit_id)}`
    : `/courses/${book.id}`
}

const VIEW_KEY = 'builp-shelf-view'

export function storedView(): ShelfView | null {
  try {
    const value = localStorage.getItem(VIEW_KEY)
    return value === 'spines' || value === 'covers' ? value : null
  } catch {
    return null
  }
}

export function storeView(view: ShelfView) {
  try {
    localStorage.setItem(VIEW_KEY, view)
  } catch {
    // Private browsing. The choice lasts until they leave the page.
  }
}
