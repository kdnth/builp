/** What a phone keyboard changes on its own while someone types. */
function plain(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2026/g, '...')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Whether a typed answer is one of the accepted ones. */
export function isAccepted(answer: string, accepted: string[]): boolean {
  const typed = plain(answer)
  return accepted.some((option) => plain(option) === typed)
}

export const BLANK = '{{blank}}'

/** Fill-in-the-blank text is markdown, but code in it often has no fence, and
 * markdown would run its lines together. */
export function withCodeFence(text: string): string {
  const isCode =
    text.includes('\n') &&
    !text.includes('```') &&
    /^[ \t]+\S|[;{}][ \t]*$|^[\w.[\]]+ = /m.test(text) &&
    !/^\s*([-*+]|\d+\.) /m.test(text)
  return isCode ? `\`\`\`\n${text}\n\`\`\`` : text
}
