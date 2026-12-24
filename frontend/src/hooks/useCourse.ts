import { useCallback, useEffect, useState } from 'react'
import { retry } from '../helpers/retry'
import { ApiError, getCourseFromApi, type CourseDetail } from '../lib/api'

export function useCourse(courseId: string | undefined) {
  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    if (!courseId) {
      setLoading(false)
      setNotFound(true)
      return () => {}
    }

    let cancelled = false
    setLoading(true)
    setNotFound(false)
    setError(null)

    retry(() => getCourseFromApi(courseId))
      .then((result) => {
        if (cancelled) return
        setCourse(result)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true)
        } else {
          setError(
            err instanceof ApiError
              ? err.message
              : "We couldn't load this course. Check your connection and try again.",
          )
        }
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [courseId])

  useEffect(() => load(), [load])

  return { course, setCourse, loading, notFound, error, refetch: load }
}
