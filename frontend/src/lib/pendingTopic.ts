// What a visitor typed on the welcome page, kept while they make an account.
const KEY = 'builp-pending-topic'

export function savePendingTopic(topic: string) {
  try {
    sessionStorage.setItem(KEY, topic)
    // The newer wish wins.
    sessionStorage.removeItem(RETURN_KEY)
  } catch {
    // Private browsing. They can type it again.
  }
}

export function pendingTopic(): string {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearPendingTopic() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing was kept.
  }
}

const RETURN_KEY = 'builp-return-to'

/** Remember the page someone signs in from. */
export function saveReturnPath(path: string) {
  try {
    sessionStorage.setItem(RETURN_KEY, path)
  } catch {
    // They land on the home page instead.
  }
}

function takeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY)
    sessionStorage.removeItem(RETURN_KEY)
    return path
  } catch {
    return null
  }
}

/** Where signing in leads: back to the course they were looking at, on with
 * the one they asked for, or home. Call it once, when leaving. */
export function afterSignIn(): string {
  return takeReturnPath() ?? (pendingTopic() ? '/courses/generate' : '/')
}
