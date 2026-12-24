import { useCallback, useEffect, useState } from 'react'
import { progressSettled } from './useCourseProgress'
import { ApiError, getShelf, setOnDisplay, type Shelf } from '../lib/api'

export function useShelf(userId: string | undefined) {
  const [shelf, setShelf] = useState<Shelf | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!userId) return
    try {
      await progressSettled()
      setShelf(await getShelf())
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We couldn't load your courses. Check your connection and try again.",
      )
    }
  }, [userId])

  useEffect(() => {
    void refetch()
  }, [refetch])

  /** Shows the change right away. If it doesn't save, the shelf goes back to
   * what the server has, and this throws. */
  const display = useCallback(
    async (courseId: string, on: boolean) => {
      setShelf(
        (current) =>
          current && {
            ...current,
            books: current.books.map((book) =>
              book.id === courseId
                ? {
                    ...book,
                    displayed_at: on ? new Date().toISOString() : null,
                  }
                : book,
            ),
          },
      )
      try {
        await setOnDisplay(courseId, on)
      } catch (err) {
        await refetch()
        throw err
      }
    },
    [refetch],
  )

  return { shelf, error, refetch, display }
}
