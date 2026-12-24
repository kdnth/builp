import { expect, test } from 'vitest'
import { currentPlace } from './reportPlace'

const pageWith = (detail: string | null) =>
  ({
    querySelector: () =>
      detail === null ? null : { getAttribute: () => detail },
  }) as unknown as ParentNode

test('says which lesson and step, when the page does', () => {
  expect(currentPlace('/courses/c/units/u', pageWith('Loops, step 2'))).toEqual(
    {
      page: '/courses/c/units/u',
      pageDetail: 'Loops, step 2',
      jobId: undefined,
    },
  )
})

test('ties a course request to its report', () => {
  expect(currentPlace('/courses/generate/job-1', pageWith(null))).toEqual({
    page: '/courses/generate/job-1',
    pageDetail: undefined,
    jobId: 'job-1',
  })
  expect(currentPlace('/courses/generate', pageWith(null)).jobId).toBe(
    undefined,
  )
})

test('fits what the server accepts', () => {
  const place = currentPlace('/' + 'x'.repeat(999), pageWith('y'.repeat(999)))
  expect(place.page).toHaveLength(300)
  expect(place.pageDetail).toHaveLength(500)
})
