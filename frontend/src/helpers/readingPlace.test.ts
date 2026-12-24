import { beforeEach, expect, it, vi } from 'vitest'
import { loadPlace, readerKey, savePlace } from './readingPlace'

const key = readerKey('me', 'course')

beforeEach(() => {
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => items.get(name) ?? null,
    setItem: (name: string, value: string) => items.set(name, value),
    removeItem: (name: string) => items.delete(name),
  })
})

it('comes back to the same page', () => {
  savePlace(key, { pageId: 'c', done: ['b'] })
  expect(loadPlace(key, ['a', 'b', 'c'])).toEqual({ page: 2, done: ['b'] })
  expect(loadPlace(readerKey('you', 'course'), ['a'])).toEqual({
    page: 0,
    done: [],
  })
})

it('copes with pages the author moved or removed', () => {
  savePlace(key, { pageId: 'c', done: ['b', 'x'] })
  expect(loadPlace(key, ['c', 'b']).page).toBe(0)
  expect(loadPlace(key, ['a', 'b'])).toEqual({ page: 0, done: ['b'] })
})

it('starts over after finishing, and on anything unreadable', () => {
  savePlace(key, { pageId: 'b', done: [] })
  savePlace(key, null)
  expect(loadPlace(key, ['a', 'b']).page).toBe(0)
  localStorage.setItem(key, '{oops')
  expect(loadPlace(key, ['a', 'b']).page).toBe(0)
})

it('works without storage', () => {
  vi.stubGlobal('localStorage', undefined)
  savePlace(key, { pageId: 'b', done: [] })
  expect(loadPlace(key, ['a', 'b']).page).toBe(0)
})
