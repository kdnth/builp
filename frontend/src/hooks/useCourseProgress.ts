import { useCallback, useEffect, useRef, useState } from 'react'
import { notifications } from '@mantine/notifications'
import { ApiError, completeLesson, getProgress } from '../lib/api'
import { useAuthSession } from '../lib/auth'
import { retry } from '../helpers/retry'

// Completions on their way to the server, from any course.
const saving = new Set<Promise<unknown>>()

/** Waits for a lesson finished a moment ago, so a page opened right after
 * counts it. Not for long: a slow save must not hold the page up. */
export async function progressSettled(): Promise<void> {
  if (saving.size === 0) return
  await Promise.race([
    Promise.allSettled(saving),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ])
}

export function useCourseProgress(courseId: string) {
  const session = useAuthSession()
  const isSignedIn = !session.isPending && session.data !== null

  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(
    () => new Set(),
  )
  // Which course the ids above were loaded for. Until it matches, "no
  // lessons complete" means "not known yet", and nothing should be locked or
  // redirected because of it.
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const loading = session.isPending || (isSignedIn && loadedFor !== courseId)

  // Lessons whose completion is stored or on its way, so a second call for
  // the same lesson does not send a second request.
  const syncedLessonIds = useRef<Set<string>>(new Set())

  useEffect(() => {
    setCompletedLessonIds(new Set())
    syncedLessonIds.current = new Set()
    setLoadedFor(null)
    if (!isSignedIn) return

    let cancelled = false
    retry(() => getProgress(courseId))
      .then((result) => {
        if (cancelled) return
        // Merge: a lesson finished while this was loading is already in the
        // set, and may not be in the response.
        setCompletedLessonIds(
          (prev) => new Set([...prev, ...result.completed_lesson_ids]),
        )
        for (const id of result.completed_lesson_ids) {
          syncedLessonIds.current.add(id)
        }
      })
      .catch((err: unknown) => {
        // A 4xx is about the course (deleted, damaged). Its page says so.
        if (cancelled || (err instanceof ApiError && err.status < 500)) return
        notifications.show({
          id: 'progress-load-failed',
          color: 'red',
          title: "We couldn't load your progress",
          message: "Don't worry, it's still saved. Reload the page to see it.",
        })
      })
      .finally(() => {
        if (!cancelled) setLoadedFor(courseId)
      })

    return () => {
      cancelled = true
    }
  }, [courseId, isSignedIn])

  const markLessonComplete = useCallback(
    (lessonId: string) => {
      if (!isSignedIn) return

      // Show it right away and save it in the background.
      setCompletedLessonIds((prev) =>
        prev.has(lessonId) ? prev : new Set([...prev, lessonId]),
      )

      if (syncedLessonIds.current.has(lessonId)) return
      syncedLessonIds.current.add(lessonId)
      const synced = syncedLessonIds.current
      const save = retry(() => completeLesson(courseId, lessonId))
      saving.add(save)
      void save
        .finally(() => saving.delete(save))
        .catch(() => {
          synced.delete(lessonId)
          const id = `progress-save-failed-${lessonId}`
          notifications.show({
            id,
            color: 'red',
            title: "We couldn't save your progress",
            message: 'Check your connection, then tap here to try again.',
            autoClose: false,
            style: { cursor: 'pointer' },
            onClick: () => {
              notifications.hide(id)
              markLessonCompleteRef.current(lessonId)
            },
          })
        })
    },
    [courseId, isSignedIn],
  )

  const markLessonCompleteRef = useRef(markLessonComplete)
  useEffect(() => {
    markLessonCompleteRef.current = markLessonComplete
  }, [markLessonComplete])

  const resetProgress = useCallback(() => {
    setCompletedLessonIds(new Set())
    syncedLessonIds.current = new Set()
  }, [])

  return {
    completedLessonIds,
    markLessonComplete,
    resetProgress,
    isSignedIn,
    loading,
  }
}
