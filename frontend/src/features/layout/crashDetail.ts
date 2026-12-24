/** What a developer needs from a crash, for the report. */
export function crashDetail(error: unknown, componentStack?: string | null) {
  const text =
    error instanceof Error
      ? // Chrome repeats the message at the top of the stack. Safari doesn't.
        error.stack?.includes(error.message)
        ? error.stack
        : `${error.name}: ${error.message}\n${error.stack ?? ''}`
      : `Thrown: ${String(error)}`
  return [text.trim().slice(0, 5000), componentStack?.trim().slice(0, 2900)]
    .filter(Boolean)
    .join('\n\nIn:\n')
}
