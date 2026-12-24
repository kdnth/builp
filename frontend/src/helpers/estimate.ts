import type { Estimate } from '../types/estimate'

type Slider = Pick<Estimate, 'min' | 'max' | 'step' | 'answer' | 'tolerance'>

/** Why no spot on the slider would count as right, or null. The API checks
 * the same in backend/app/schemas/course.py. */
export function estimateProblem(slider: Slider): string | null {
  const { min, max, step, answer, tolerance } = slider
  if (!(min < answer && answer < max)) {
    return 'has to be between the two ends of the slider'
  }
  if (step > max - min) return 'needs a smaller slider step'
  const nearest = min + Math.round((answer - min) / step) * step
  return Math.abs(nearest - answer) > tolerance + 1e-9
    ? 'falls between two slider steps, so nobody could pick it'
    : null
}

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })

function singular(unit: string): string {
  if (/ies$/.test(unit)) return unit.replace(/ies$/, 'y')
  if (/(ch|sh|x|ss)es$/.test(unit)) return unit.replace(/es$/, '')
  return unit.replace(/([^s])s$/, '$1')
}

/** "12,500 miles", but "1969", because four digits are often a year. */
export function withUnit(value: number, unit?: string | null): string {
  const number =
    Math.abs(value) < 10_000
      ? String(Number(value.toFixed(6)))
      : format.format(value)
  if (!unit) return number
  if (unit === '$') return `$${number}`
  if (unit === '%') return `${number}%`
  return `${number} ${number === '1' ? singular(unit) : unit}`
}

export type GuessResult = 'right' | 'low' | 'high'

export function judgeGuess(guess: number, slider: Slider): GuessResult {
  if (Math.abs(guess - slider.answer) <= slider.tolerance + 1e-9) return 'right'
  return guess < slider.answer ? 'low' : 'high'
}

/** Close enough to say so, without giving the answer away. */
export function isWarm(guess: number, slider: Slider): boolean {
  const near = Math.max(slider.tolerance * 3, (slider.max - slider.min) * 0.1)
  return Math.abs(guess - slider.answer) <= near
}

/** The nearest spot the slider can stop at. */
export function snapTo({ min, max, step }: Slider, value: number): number {
  const snapped = min + Math.round((value - min) / step) * step
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(6))
}

/** The middle, unless that would already be right. */
export function startingGuess(slider: Slider): number {
  const middle = snapTo(slider, (slider.min + slider.max) / 2)
  return judgeGuess(middle, slider) === 'right' ? slider.min : middle
}
