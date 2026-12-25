import type { Cover } from '../types/cover'

export interface ShareContent {
  title: string
  message: string
  url: string
}

export interface SharedCourse {
  id: string
  title: string
  cover: Cover
}

/** Apps remember a link's preview by its address. This changes with the title
 * or cover, so a link shared after a change gets a new preview. */
export function linkVersion({ title, cover }: SharedCourse): string {
  let hash = 5381
  for (const char of `${cover.art} ${cover.color} ${title}`) {
    hash = (Math.imul(hash, 33) ^ char.codePointAt(0)!) >>> 0
  }
  return hash.toString(36)
}

export function shareContent(
  course: SharedCourse,
  origin: string,
): ShareContent {
  return {
    title: course.title,
    message: `I think you'd like this course on builp! It's called "${course.title}".`,
    url: `${origin}/courses/${encodeURIComponent(course.id)}?v=${linkVersion(course)}`,
  }
}

export function emailLink(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/** "?&" because some iPhones only read the body after "&", and everything else
 * wants a "?" first. */
export function textMessageLink(body: string): string {
  return `sms:?&body=${encodeURIComponent(body)}`
}
