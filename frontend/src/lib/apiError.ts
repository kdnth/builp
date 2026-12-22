export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/**
 * What the user reads when a request fails.
 *
 * The API writes `detail` as a string only when it is meant for people. A
 * validation dump (a list), a server error, or a proxy's HTML page is for
 * developers: `ensureOk` in api.ts logs it, and the user gets the fallback.
 */
export function userMessage(
  status: number,
  body: unknown,
  fallbackMessage: string,
): string {
  if (status === 401) return "You've been signed out. Sign in to keep going."
  if (status < 500 && body && typeof body === 'object' && 'detail' in body) {
    const { detail } = body
    if (typeof detail === 'string' && detail.trim()) return detail
  }
  return `${fallbackMessage} Try again.`
}
