import { describe, expect, it } from 'vitest'
import { placeOf } from './place'

describe('placeOf', () => {
  it.each([
    ['/', 'shelf'],
    ['/explore', 'shelf'],
    ['/courses/abc', 'shelf'],
    ['/courses/abc/edit', 'shelf'],
    ['/courses/abc/cover', 'shelf'],
    ['/courses/abc/units/u1', 'lesson'],
    ['/courses/generate', 'shelf'],
    ['/courses/generate/job1', 'making'],
  ])('%s is the %s', (path, place) => {
    expect(placeOf(path)).toBe(place)
  })
})
