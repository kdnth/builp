import type { CSSProperties } from 'react'
import type { Cover, CoverColor } from '../../types/cover'

export const COVER_COLORS: Record<
  CoverColor,
  { name: string; paper: string; stamp: string }
> = {
  yellow: { name: 'Yellow', paper: '#ffc933', stamp: '#ad8004' },
  red: { name: 'Red', paper: '#ff5b3a', stamp: '#b12105' },
  green: { name: 'Green', paper: '#8fe0be', stamp: '#2ea774' },
  blue: { name: 'Blue', paper: '#7cc8ff', stamp: '#057fd6' },
  // Set in index.css, because it differs around a light lesson.
  purple: { name: 'Purple', paper: 'var(--cover-purple)', stamp: '#8e3db7' },
}

/** Sets --cover and --stamp for what's drawn inside. */
export function coverStyle(cover: Cover): CSSProperties {
  const { paper, stamp } = COVER_COLORS[cover.color]
  return { '--cover': paper, '--stamp': stamp } as CSSProperties
}

export interface CoverTitle {
  main: string
  sub: string | null
}

/** "Fetching with JavaScript: Async Data" is a title and a subtitle, the way
 * a printed book sets them. */
export function splitTitle(title: string): CoverTitle {
  const at = title.indexOf(': ')
  if (at < 3 || at + 2 >= title.length) return { main: title, sub: null }
  return { main: title.slice(0, at), sub: title.slice(at + 2) }
}

/** Longer titles are set smaller. In hundredths of the cover's width. */
export function titleSize(main: string): number {
  const longestWord = Math.max(...main.split(/\s+/).map((w) => w.length))
  const byLength =
    main.length <= 16
      ? 14.5
      : main.length <= 34
        ? 12
        : main.length <= 60
          ? 9.5
          : 7.5
  // Keep a long word on one line where possible: about 0.58em per letter,
  // in the 62% of the cover left of the bookmark.
  const byWord = 62 / (longestWord * 0.58)
  return Math.max(6.5, Math.round(Math.min(byLength, byWord) * 10) / 10)
}

/** The first letter or digit, for a cover without a drawing. */
export function coverLetter(title: string): string {
  const match = title.match(/[\p{L}\p{N}]/u)
  return match ? match[0].toLocaleUpperCase() : '?'
}

/** How far down a cover its bookmark hangs, from 0 to 1. It stops short of
 * the stamp in the corner. */
export function bookmarkLength(
  completed: number,
  total: number,
): number | null {
  if (completed <= 0 || total <= 0) return null
  return Math.min(0.78, completed / total)
}
