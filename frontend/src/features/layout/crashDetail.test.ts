import { expect, test } from 'vitest'
import { crashDetail } from './crashDetail'

test('keeps the message when the stack leaves it out, as in Safari', () => {
  const error = new TypeError('x is null')
  error.stack = 'render@index.js:1:2'
  expect(crashDetail(error, '\n  at Page')).toBe(
    'TypeError: x is null\nrender@index.js:1:2\n\nIn:\nat Page',
  )
})

test('does not repeat a message the stack already has', () => {
  const error = new Error('broke')
  expect(crashDetail(error).match(/broke/g)).toHaveLength(1)
})

test('handles anything thrown, and fits what the server accepts', () => {
  expect(crashDetail('oops')).toBe('Thrown: oops')
  expect(crashDetail(undefined)).toBe('Thrown: undefined')
  const error = new Error('x'.repeat(9999))
  expect(crashDetail(error, 'y'.repeat(9999)).length).toBeLessThan(8000)
})
