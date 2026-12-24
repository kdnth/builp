import type { TestCase } from '../../types/testCase'
import type { FunctionTestResult, RawTestResult } from './types'

/** Whether two JSON values are the same. The order of an object's keys is not
 * part of its value. backend/app/agent/checks.py compares the same way. */
export function outputMatches(actual: unknown, expected: unknown): boolean {
  if (actual === expected) return true
  if (
    typeof actual !== 'object' ||
    typeof expected !== 'object' ||
    actual === null ||
    expected === null ||
    Array.isArray(actual) !== Array.isArray(expected)
  ) {
    return false
  }
  const actualEntries = Object.entries(actual)
  return (
    actualEntries.length === Object.keys(expected).length &&
    actualEntries.every(
      ([key, value]) =>
        Object.hasOwn(expected, key) &&
        outputMatches(value, (expected as Record<string, unknown>)[key]),
    )
  )
}

export function toTestResult(
  testCase: TestCase,
  raw: RawTestResult,
): FunctionTestResult {
  if (raw.error !== undefined) {
    return { testCase, passed: false, error: raw.error, line: raw.line }
  }
  const actualOutput =
    raw.outputJson === undefined ? undefined : JSON.parse(raw.outputJson)
  return {
    testCase,
    actualOutput,
    passed: outputMatches(actualOutput, testCase.expectedOutput),
  }
}
