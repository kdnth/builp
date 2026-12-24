export interface ShareContent {
  title: string
  message: string
  url: string
}

export function shareContent(
  course: { id: string; title: string },
  origin: string,
): ShareContent {
  return {
    title: course.title,
    message: `I think you'd like this course on builp! It's called "${course.title}".`,
    url: `${origin}/courses/${encodeURIComponent(course.id)}`,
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
