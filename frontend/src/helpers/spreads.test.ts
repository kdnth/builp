import { describe, expect, it } from 'vitest'
import type { LessonView } from '../types/lessonView'
import { lessonSpreads } from './spreads'

const read = { id: 'r', title: 'R', markdown: '' } as LessonView
const quiz = { id: 'q', title: 'Q', activities: [] } as LessonView
const code = { id: 'c', title: 'C', type: 'function' } as unknown as LessonView

describe('lessonSpreads', () => {
  it('puts a reading beside its practice on a wide screen', () => {
    expect(lessonSpreads([read, quiz, read, quiz], true)).toEqual([
      [0, 1],
      [2, 3],
    ])
  })
  it('shows one page at a time otherwise', () => {
    expect(lessonSpreads([read, quiz], false)).toEqual([[0], [1]])
  })
  it('gives code the whole width, and never pairs two practices', () => {
    expect(lessonSpreads([read, code, quiz, quiz, read], true)).toEqual([
      [0],
      [1],
      [2],
      [3],
      [4],
    ])
  })
  it('keeps every page exactly once, in order', () => {
    const pages = [quiz, read, read, quiz, code, read, quiz]
    expect(lessonSpreads(pages, true).flat()).toEqual(pages.map((_, i) => i))
  })
  it('copes with no pages', () => {
    expect(lessonSpreads([], true)).toEqual([])
  })
})
