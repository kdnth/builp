import { useState } from 'react'
import { BookmarkSimpleIcon } from '@phosphor-icons/react'
import {
  ApiError,
  saveCourse,
  unsaveCourse,
  type CourseSummary,
} from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import { CoverTile, TileButton } from '../books/CoverGrid'
import UnsaveCourseModal from './UnsaveCourseModal'

/** Someone's course, out where anyone can save it. */
export default function LibraryTile({
  course,
  onTagClick,
  onSavedChange,
  onError,
}: {
  course: CourseSummary
  onTagClick: (tag: string) => void
  onSavedChange?: () => void
  onError: (message: string | null) => void
}) {
  const userId = useAuthSession().data?.user.id
  const mine = userId !== undefined && course.owner_user_id === userId
  // null until they change it, then what they changed it to.
  const [changedTo, setChangedTo] = useState<boolean | null>(null)
  const [working, setWorking] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const saved = changedTo ?? course.saved

  async function toggle() {
    onError(null)
    setWorking(true)
    try {
      await (saved ? unsaveCourse(course.id) : saveCourse(course.id))
      setChangedTo(!saved)
      onSavedChange?.()
    } catch (err) {
      onError(
        err instanceof ApiError ? err.message : "That didn't save. Try again.",
      )
    } finally {
      setWorking(false)
      setConfirming(false)
    }
  }

  const lessons = `${course.lesson_count} lesson${course.lesson_count === 1 ? '' : 's'}`

  return (
    <>
      <CoverTile
        course={course}
        meta={lessons}
        author={course.author}
        mine={mine}
        onTagClick={onTagClick}
        action={
          userId && !mine ? (
            <TileButton
              label={saved ? 'Remove from My Courses' : 'Save to My Courses'}
              pressed={saved}
              disabled={working}
              onClick={() => (saved ? setConfirming(true) : void toggle())}
            >
              <BookmarkSimpleIcon
                size={24}
                weight={saved ? 'fill' : 'regular'}
                color={saved ? 'var(--mark)' : undefined}
              />
            </TileButton>
          ) : undefined
        }
      />
      <UnsaveCourseModal
        opened={confirming}
        courseTitle={course.title}
        working={working}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void toggle()}
      />
    </>
  )
}
