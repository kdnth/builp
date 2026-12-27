export interface Day<R, C> {
  /** Unique, and the same for everything that day. */
  key: string
  label: string
  reports: R[]
  courses: C[]
}

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

function dayLabel(date: Date, now: Date): string {
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (dayKey(date) === dayKey(now)) return 'Today'
  if (dayKey(date) === dayKey(yesterday)) return 'Yesterday'
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

/** Newest day first, by the calendar of whoever is looking. */
export function groupByDay<
  R extends { created_at: string },
  C extends { created_at: string },
>(reports: R[], courses: C[], now = new Date()): Day<R, C>[] {
  const days = new Map<string, Day<R, C> & { at: number }>()
  const dayOf = (iso: string) => {
    const date = new Date(iso)
    const key = dayKey(date)
    const day = days.get(key) ?? {
      key,
      label: dayLabel(date, now),
      reports: [],
      courses: [],
      at: new Date(date).setHours(0, 0, 0, 0),
    }
    days.set(key, day)
    return day
  }
  for (const report of reports) dayOf(report.created_at).reports.push(report)
  for (const course of courses) dayOf(course.created_at).courses.push(course)
  return [...days.values()]
    .sort((a, b) => b.at - a.at)
    .map(({ at: _at, ...day }) => day)
}
