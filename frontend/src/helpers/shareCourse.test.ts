import { describe, expect, it } from 'vitest'
import { emailLink, shareContent, textMessageLink } from './shareCourse'

describe('shareContent', () => {
  it('names the course and links to its page', () => {
    const content = shareContent(
      { id: 'abc-1', title: 'How to Read a Dog' },
      'https://builp.kdnth.co',
    )
    expect(content.message).toBe(
      'I think you\'d like this course on builp! It\'s called "How to Read a Dog".',
    )
    expect(content.url).toBe('https://builp.kdnth.co/courses/abc-1')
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
