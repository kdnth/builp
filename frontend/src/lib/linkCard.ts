import type { Cover } from '../types/cover.ts'

/** The picture an app shows with a shared link, in the size they ask for. */
export const LINK_CARD_SIZE = { width: 1200, height: 630 }

/** A different cover is a different file, so no copy of one goes stale. */
export function linkCardPath({ art, color }: Cover): string {
  return `/link-cards/${art}-${color}.png`
}
