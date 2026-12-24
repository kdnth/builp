import type { LessonView } from '../types/lessonView'
import { isInteractivePractice, isWrittenLesson } from './typeGuards'

/** Which pages lie open together, as indexes into `pages`. On a wide screen a
 * reading sits next to the practice that follows it. Code always gets both
 * pages to itself, because it needs the width. */
export function lessonSpreads(pages: LessonView[], wide: boolean): number[][] {
  const spreads: number[][] = []
  for (let index = 0; index < pages.length; index++) {
    const next = pages[index + 1]
    if (
      wide &&
      next !== undefined &&
      isWrittenLesson(pages[index]) &&
      isInteractivePractice(next)
    ) {
      spreads.push([index, index + 1])
      index++
    } else {
      spreads.push([index])
    }
  }
  return spreads
}
