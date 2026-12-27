import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../lib/api'

export const errorText = (err: unknown) =>
  err instanceof ApiError
    ? err.message
    : "We couldn't reach the server. Check your connection."

/** Loads something and keeps it fresh. `load` has to be stable: a new one
 * loads again, and the old data stays up until it arrives. */
export function useLive<T>(load: () => Promise<T>, everyMs: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Only the newest request may change the page, or a slow refresh could
  // bring back a report that was just closed.
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++latest.current
    try {
      const result = await load()
      if (request !== latest.current) return
      setData(result)
      setError(null)
    } catch (err) {
      if (request === latest.current) setError(errorText(err))
    }
  }, [load])

  useEffect(() => {
    void refresh()
    // A hidden tab does not ask. It catches up when it is opened again.
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const timer = setInterval(refreshIfVisible, everyMs)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      latest.current += 1
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [refresh, everyMs])

  return { data, error, refresh }
}
