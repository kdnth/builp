import { describe, expect, it } from 'vitest'
import {
  estimateProblem,
  isWarm,
  judgeGuess,
  snapTo,
  startingGuess,
  withUnit,
} from './estimate'

const moon = { min: 1950, max: 1990, step: 1, answer: 1969, tolerance: 2 }

describe('the guessing game', () => {
  it('counts a close guess and points the way otherwise', () => {
    expect(judgeGuess(1969, moon)).toBe('right')
    expect(judgeGuess(1971, moon)).toBe('right')
    expect(judgeGuess(1960, moon)).toBe('low')
    expect(judgeGuess(1980, moon)).toBe('high')
    expect(isWarm(1974, moon)).toBe(true)
    expect(isWarm(1985, moon)).toBe(false)
  })

  it('does not lose a guess to decimals', () => {
    const slider = { min: 0, max: 1, step: 0.1, answer: 0.3, tolerance: 0 }
    expect(judgeGuess(0.1 + 0.2, slider)).toBe('right')
    expect(estimateProblem(slider)).toBeNull()
  })

  it('writes years without a comma and big numbers with one', () => {
    expect(withUnit(1969)).toBe('1969')
    expect(withUnit(238900, 'miles')).toBe('238,900 miles')
    expect(withUnit(2500, '$')).toBe('$2500')
    expect(withUnit(1, 'seconds')).toBe('1 second')
    expect(withUnit(1, 'inches')).toBe('1 inch')
    expect(withUnit(1, 'glass')).toBe('1 glass')
    expect(withUnit(40, '%')).toBe('40%')
    expect(withUnit(0.1 + 0.2)).toBe('0.3')
  })

  it('never starts on the answer', () => {
    expect(startingGuess({ ...moon, answer: 1960 })).toBe(1970)
    expect(startingGuess(moon)).toBe(1950)
  })

  it('stays on the slider', () => {
    expect(snapTo({ ...moon, step: 7 }, 1989)).toBe(1990)
    expect(snapTo(moon, 1900)).toBe(1950)
  })

  it.each([
    [{ ...moon, answer: 1950 }, 'between the two ends'],
    [{ ...moon, answer: NaN }, 'between the two ends'],
    [{ ...moon, step: 100 }, 'smaller slider step'],
    [{ ...moon, step: 10, tolerance: 0 }, 'between two slider steps'],
  ])('refuses a slider nobody could win: %o', (slider, reason) => {
    expect(estimateProblem(slider)).toContain(reason)
  })
})
