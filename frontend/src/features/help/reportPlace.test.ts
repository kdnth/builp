import { describe, expect, it, test } from 'vitest'
import { courseOnPage, currentPlace } from './reportPlace'

const pageWith = (attributes: Record<string, string>) =>
  ({
    querySelector: (selector: string) =>
      selector.slice(1, -1) in attributes
        ? { getAttribute: (name: string) => attributes[name] }
        : null,
  }) as unknown as ParentNode

test('says which lesson and step, when the page does', () => {
  expect(
    currentPlace(
      '/courses/c/units/u',
      pageWith({ 'data-report-detail': 'Loops, step 2' }),
    ),
  ).toEqual({
    page: '/courses/c/units/u',
    pageDetail: 'Loops, step 2',
    jobId: undefined,
  })
})

test('ties a course request to its report', () => {
  expect(currentPlace('/courses/generate/job-1', pageWith({}))).toEqual({
    page: '/courses/generate/job-1',
    pageDetail: undefined,
    jobId: 'job-1',
  })
  expect(currentPlace('/courses/generate', pageWith({})).jobId).toBe(undefined)
})

test('fits what the server accepts', () => {
  const place = currentPlace(
    '/' + 'x'.repeat(999),
    pageWith({
      'data-report-detail': 'y'.repeat(999),
      'data-report-error': 'z'.repeat(9999),
    }),
  )
  expect(place.page).toHaveLength(300)
  expect(place.pageDetail).toHaveLength(500)
  expect(place.errorDetail).toHaveLength(8000)
})

test('carries the error from a crashed page', () => {
  const crashed = pageWith({ 'data-report-error': 'TypeError: x' })
  expect(currentPlace('/', crashed).errorDetail).toBe('TypeError: x')
})

describe('courseOnPage', () => {
  it.each([
    ['/courses/abc', 'abc'],
    ['/courses/abc/units/u1', 'abc'],
    ['/courses/new', null],
    ['/courses/generate/job', null],
    ['/help', null],
    [undefined, null],
  ])('%s is about %s', (page, id) => {
    expect(courseOnPage(page)).toBe(id)
  })
})
