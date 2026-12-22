import { describe, expect, it } from 'vitest'
import type { Course } from '../types/course'
import { isLessonUnlocked, isUnitUnlocked, resumeLessonIndex } from './progress'

const course = {
  id: 'c',
  title: 'C',
  courseType: 'general',
  units: [
    { id: 'u1', title: 'U1', lessons: [{ id: 'a' }, { id: 'b' }] },
    { id: 'u2', title: 'U2', lessons: [{ id: 'c' }, { id: 'd' }] },
  ],
} as unknown as Course
const [unit1] = course.units

describe('unlocking', () => {
  it('opens a lesson once the one before it is complete', () => {
    expect(isLessonUnlocked(new Set(), unit1, 0)).toBe(true)
    expect(isLessonUnlocked(new Set(), unit1, 1)).toBe(false)
    expect(isLessonUnlocked(new Set(['a']), unit1, 1)).toBe(true)
  })

  it('opens a unit once the one before it is complete', () => {
    expect(isUnitUnlocked(new Set(['a']), course, 1)).toBe(false)
    expect(isUnitUnlocked(new Set(['a', 'b']), course, 1)).toBe(true)
  })

  it('keeps finished work open when the author adds a lesson before it', () => {
    expect(isLessonUnlocked(new Set(['b']), unit1, 1)).toBe(true)
    expect(isUnitUnlocked(new Set(['a', 'c']), course, 1)).toBe(true)
  })
})

describe('resumeLessonIndex', () => {
  it('is the first unfinished lesson, or the last one', () => {
    expect(resumeLessonIndex(new Set(), unit1)).toBe(0)
    expect(resumeLessonIndex(new Set(['a']), unit1)).toBe(1)
    expect(resumeLessonIndex(new Set(['a', 'b']), unit1)).toBe(1)
  })
})
