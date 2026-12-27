import { describe, expect, it } from 'vitest'
import { groupByDay } from './days'

const now = new Date(2026, 11, 27, 9)
const at = (id: string, ...date: [number, number, number, number]) => ({
  id,
  created_at: new Date(...date).toISOString(),
})

describe('groupByDay', () => {
  it('puts reports and courses from one day together, newest day first', () => {
    const days = groupByDay(
      [at('r1', 2026, 11, 27, 8), at('r2', 2026, 11, 20, 8)],
      [at('c1', 2026, 11, 27, 0), at('c2', 2026, 11, 26, 23)],
      now,
    )
    expect(
      days.map((day) => [
        day.reports.map(({ id }) => id),
        day.courses.map(({ id }) => id),
      ]),
    ).toEqual([
      [['r1'], ['c1']],
      [[], ['c2']],
      [['r2'], []],
    ])
    expect(days.map((day) => day.label).slice(0, 2)).toEqual([
      'Today',
      'Yesterday',
    ])
  })

  it('names the year only when it is not this one', () => {
    const [recent, old] = groupByDay(
      [at('r1', 2026, 10, 3, 8), at('r2', 2025, 10, 3, 8)],
      [],
      now,
    )
    expect(recent.label).not.toContain('2026')
    expect(old.label).toContain('2025')
  })

  it('knows yesterday across a new year', () => {
    const [day] = groupByDay(
      [],
      [at('c', 2025, 11, 31, 22)],
      new Date(2026, 0, 1, 7),
    )
    expect(day.label).toBe('Yesterday')
  })
})
