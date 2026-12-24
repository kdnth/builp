import { expect, it } from 'vitest'
import { outputMatches } from './compareOutput'

it.each([
  [
    'keys in another order',
    { a: 1, b: { c: 2, d: 3 } },
    { b: { d: 3, c: 2 }, a: 1 },
  ],
  ['equal arrays', [1, [2]], [1, [2]]],
  ['null', null, null],
  ['2.0 and 2', 2.0, 2],
])('accepts %s', (_name, actual, expected) => {
  expect(outputMatches(actual, expected)).toBe(true)
})

it.each([
  ['arrays in another order', [1, 2], [2, 1]],
  ['a missing key', { a: 1 }, { a: 1, b: null }],
  ['an extra key', { a: 1, b: 2 }, { a: 1 }],
  ['a different key', { a: undefined }, { b: undefined }],
  ['an array for an object', [], {}],
  ['null for an object', null, {}],
  ['nothing for null', undefined, null],
  ['text for a number', '1', 1],
])('refuses %s', (_name, actual, expected) => {
  expect(outputMatches(actual, expected)).toBe(false)
})
