import { describe, expect, it } from 'vitest'
import type { ShelfBook } from '../../lib/api'
import { COVER_ARTS } from '../../types/cover'
import { bookmarkLength, coverLetter, splitTitle, titleSize } from './cover'
import { ART_NAMES } from './coverArt'
import {
  arrangeShelf,
  matchesFilter,
  packShelves,
  progressText,
  readAction,
  readPath,
  spineHeight,
  spineWidth,
} from './shelf'

const book = (id: string, over: Partial<ShelfBook> = {}): ShelfBook => ({
  id,
  title: id,
  course_type: 'general',
  unit_count: 1,
  lesson_count: 9,
  tags: [],
  owner_user_id: null,
  author: null,
  saved: true,
  visibility: 'public',
  visibility_locked: false,
  cover: { art: 'letter', color: 'red' },
  completed_count: 0,
  last_read_at: null,
  next_lesson: { title: 'One', unit_id: 'u1' },
  displayed_at: null,
  ...over,
})

describe('packShelves', () => {
  const books = Array.from({ length: 130 }, (_, i) => 1 + (i % 80))

  it.each([740, 872, 1108])(
    'loses nothing and overflows nothing at %i',
    (room) => {
      const shelves = packShelves(books, room, spineWidth)
      expect(shelves.flat()).toEqual(books)
      for (const shelf of shelves) {
        expect(shelf.length).toBeGreaterThan(0)
        const width = shelf.reduce((sum, b) => sum + spineWidth(b) + 3, -3)
        expect(width).toBeLessThanOrEqual(room)
        // With one pulled out, the others can still squeeze in beside it.
        expect((shelf.length - 1) * (28 + 3) + 450).toBeLessThanOrEqual(room)
      }
    },
  )
  it('makes no empty shelf', () => {
    expect(packShelves([], 1000, spineWidth)).toEqual([])
  })
  it('still shows a book that is wider than the shelf', () => {
    expect(packShelves([80, 80], 50, spineWidth)).toEqual([[80], [80]])
  })
})

describe('spines', () => {
  it('get thicker with more lessons, up to a point', () => {
    expect(spineWidth(9)).toBeLessThan(spineWidth(18))
    expect(spineWidth(80)).toBe(spineWidth(60))
  })
  it('keep their height between visits', () => {
    expect(spineHeight('abc')).toBe(spineHeight('abc'))
    const heights = new Set(
      Array.from({ length: 60 }, (_, i) => spineHeight(`book-${i}`)),
    )
    expect(heights.size).toBe(5)
  })
})

describe('arrangeShelf', () => {
  const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}T00:00:00Z`

  it('is empty for someone new', () => {
    expect(arrangeShelf([], 3)).toEqual({
      recent: null,
      display: [],
      rest: [],
      room: 3,
    })
  })
  it('puts out the one they read last, or the newest', () => {
    const a = book('a')
    const b = book('b', { last_read_at: day(3) })
    const c = book('c', { last_read_at: day(9) })
    expect(arrangeShelf([a, b, c], 3).recent).toBe(c)
    expect(arrangeShelf([a, book('z')], 3).recent).toBe(a)
  })
  it('shows every book exactly once', () => {
    const books = [
      book('a', { displayed_at: day(4) }),
      book('b', { last_read_at: day(3), displayed_at: day(1) }),
      book('c'),
      book('d', { displayed_at: day(2) }),
    ]
    const { recent, display, rest, room } = arrangeShelf(books, 3)
    expect(recent?.id).toBe('b')
    expect(display.map((b) => b.id)).toEqual(['d', 'a'])
    expect(rest.map((b) => b.id)).toEqual(['c'])
    // `b` still counts as a favorite, so there's no room for a fourth.
    expect(room).toBe(0)
  })
})

describe('words on a book', () => {
  it('says how far they are', () => {
    expect(progressText(book('a'))).toBe('Not started')
    expect(progressText(book('a', { completed_count: 2 }))).toBe(
      '2 of 9 lessons',
    )
    expect(progressText(book('a', { completed_count: 9 }))).toBe('Finished')
    expect(progressText(book('a', { lesson_count: 0 }))).toBe('Not started')
    expect(readAction(book('a'))).toBe('Start reading')
    expect(readAction(book('a', { completed_count: 2 }))).toBe('Keep reading')
    expect(readAction(book('a', { completed_count: 9 }))).toBe('Read it again')
  })
  it('leads to the next lesson, or the contents', () => {
    expect(readPath(book('a'))).toBe('/courses/a/units/u1')
    expect(readPath(book('a', { next_lesson: null }))).toBe('/courses/a')
  })
})

describe('matchesFilter', () => {
  const b = book('Jazz Guitar', { tags: ['music'] })
  const all = { q: '', tag: null, courseType: 'all' }
  it('needs everything to match', () => {
    expect(matchesFilter(b, all)).toBe(true)
    expect(matchesFilter(b, { ...all, q: ' GUITAR ' })).toBe(true)
    expect(matchesFilter(b, { ...all, q: 'piano' })).toBe(false)
    expect(matchesFilter(b, { ...all, tag: 'music' })).toBe(true)
    expect(matchesFilter(b, { ...all, tag: 'math' })).toBe(false)
    expect(matchesFilter(b, { ...all, courseType: 'programming' })).toBe(false)
  })
})

describe('covers', () => {
  it('splits a subtitle off', () => {
    expect(splitTitle('Fetching: Async Data')).toEqual({
      main: 'Fetching',
      sub: 'Async Data',
    })
    for (const title of ['Knots', 'A: b', 'Time 10:30', 'Trailing: ', '']) {
      expect(splitTitle(title)).toEqual({ main: title, sub: null })
    }
  })
  it('sets longer titles and longer words smaller', () => {
    expect(titleSize('Knots')).toBeGreaterThan(
      titleSize('How to Tie Good Knots'),
    )
    expect(titleSize('Internationalization')).toBeLessThan(titleSize('Knots'))
    expect(titleSize('x'.repeat(400))).toBeGreaterThanOrEqual(6.5)
    expect(titleSize('')).toBeGreaterThan(0)
  })
  it('finds a letter in any title', () => {
    expect(coverLetter('"éclairs"')).toBe('É')
    expect(coverLetter('日本')).toBe('日')
    expect(coverLetter('3D')).toBe('3')
    expect(coverLetter('?!')).toBe('?')
  })
  it('hangs the bookmark clear of the stamp', () => {
    expect(bookmarkLength(0, 9)).toBeNull()
    expect(bookmarkLength(3, 0)).toBeNull()
    expect(bookmarkLength(9, 9)).toBe(0.78)
    expect(bookmarkLength(12, 9)).toBe(0.78)
  })
  it('names every drawing', () => {
    expect(Object.keys(ART_NAMES).sort()).toEqual([...COVER_ARTS].sort())
  })
})
