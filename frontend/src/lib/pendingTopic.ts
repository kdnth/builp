// What a visitor typed on the welcome page, kept while they make an account.
const KEY = 'builp-pending-topic'

export function savePendingTopic(topic: string) {
  try {
    sessionStorage.setItem(KEY, topic)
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

/** Where signing in leads: on with the course they asked for, or home. */
export function afterSignIn(): string {
  return pendingTopic() ? '/courses/generate' : '/'
}
