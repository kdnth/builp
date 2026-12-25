import { describe, expect, it } from 'vitest'
import {
  emailLink,
  linkVersion,
  shareContent,
  textMessageLink,
  type SharedCourse,
} from './shareCourse'

const COURSE: SharedCourse = {
  id: 'abc-1',
  title: 'How to Read a Dog',
  cover: { art: 'paw', color: 'yellow' },
}

describe('shareContent', () => {
  it('names the course and links to its page', () => {
    const content = shareContent(COURSE, 'https://builp.kdnth.co')
    expect(content.message).toBe(
      'I think you\'d like this course on builp! It\'s called "How to Read a Dog".',
    )
    expect(content.url).toBe(
      `https://builp.kdnth.co/courses/abc-1?v=${linkVersion(COURSE)}`,
    )
  })

  it('gives a new link after the cover or title changes, and only then', () => {
    const versions = [
      COURSE,
      { ...COURSE, cover: { art: 'paw', color: 'red' } as const },
      { ...COURSE, cover: { art: 'leaf', color: 'yellow' } as const },
      { ...COURSE, title: 'How to Read a Cat' },
    ].map(linkVersion)
    expect(new Set(versions).size).toBe(4)
    expect(linkVersion({ ...COURSE })).toBe(versions[0])
  })
})

describe('links', () => {
  // A raw & or # in a title would cut the message short.
  const body = 'R&B #1: 100%?\nhttps://builp.kdnth.co/courses/a'

  it('keeps the whole email', () => {
    const params = new URL(emailLink('R&B #1', body)).searchParams
    expect(params.get('subject')).toBe('R&B #1')
    expect(params.get('body')).toBe(body)
  })

  it('keeps the whole text message', () => {
    expect(new URL(textMessageLink(body)).searchParams.get('body')).toBe(body)
  })
})
