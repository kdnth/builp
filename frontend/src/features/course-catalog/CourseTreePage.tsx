import { useEffect, useState } from 'react'
import {
  Button,
  Center,
  Group,
  Loader,
  Stack,
  TagsInput,
  Text,
  Title,
} from '@mantine/core'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckIcon, LockIcon } from '@phosphor-icons/react'
import { useCourse } from '../../hooks/useCourse'
import { useCourseProgressContext } from '../../hooks/CourseProgressContext'
import { useAuthSession } from '../../lib/auth'
import { saveReturnPath } from '../../lib/pendingTopic'
import {
  ApiError,
  saveCourse,
  unsaveCourse,
  updateCourseTags,
  type CourseSummary,
} from '../../lib/api'
import LoadError from '../layout/LoadError'
import BookCover from '../books/BookCover'
import { bookmarkLength } from '../books/cover'
import { readAction } from '../books/shelf'
import AuthorName from './AuthorName'
import ChangeNameModal from './ChangeNameModal'
import DeleteCourse from './DeleteCourse'
import CourseNotFound from './CourseNotFound'
import CoursePrivacy from './CoursePrivacy'
import ShareCourse from './ShareCourse'
import UnsaveCourseModal from './UnsaveCourseModal'
import classes from './CourseTreePage.module.css'
import { downloadCourseJson } from '../../lib/downloadCourseJson'
import { hasCompletedTour, useTour } from '../tour/TourContext'
import type { TourStep } from '../tour/TourContext'
import {
  countCompletedLessons,
  countTotalLessons,
  isLessonComplete,
  isUnitComplete,
  isUnitUnlocked,
} from '../../helpers/progress'

function TagEditor({
  courseId,
  tags,
  onSaved,
}: {
  courseId: string
  tags: string[]
  onSaved: (tags: string[]) => void
}) {
  const [draft, setDraft] = useState(tags)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty =
    JSON.stringify([...draft].sort()) !== JSON.stringify([...tags].sort())

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      const result = await updateCourseTags(courseId, draft)
      onSaved(result.tags)
      setDraft(result.tags)
    } catch {
      setError("Those tags didn't save. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Group align="flex-end" gap="xs" maw={520}>
      <TagsInput
        label="Tags"
        placeholder="Add a tag"
        error={error}
        value={draft}
        onChange={setDraft}
        style={{ flex: 1 }}
      />
      <Button disabled={!dirty} loading={saving} onClick={handleSave}>
        Save
      </Button>
    </Group>
  )
}

const COURSE_TREE_TOUR_ID = 'course-tree'

const courseTreeTourSteps: TourStep[] = [
  {
    target: '[data-tour="course-progress"]',
    title: "See how far you've gotten",
    content:
      'This counts up as you finish lessons, and the bookmark slides down.',
  },
  {
    target: '[data-tour="course-tags"]',
    title: 'Tags',
    content: 'Tags make a course easier to find later.',
  },
  {
    target: '[data-tour="course-units"]',
    title: 'Start at the top',
    content: 'Finish a unit and the next one opens up.',
  },
  {
    target: '[data-tour="course-download"]',
    title: 'Keep a copy',
    content:
      'Download the course file any time. You can upload it again later.',
  },
]

export default function CourseTreePage() {
  const { courseId } = useParams<{ courseId: string }>()
  const { course, setCourse, loading, notFound, error, refetch } =
    useCourse(courseId)
  const session = useAuthSession()
  const {
    completedLessonIds,
    resetProgress,
    loading: progressLoading,
  } = useCourseProgressContext()
  const { start } = useTour()
  const navigate = useNavigate()
  const [savingCourse, setSavingCourse] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [unsaveConfirmOpen, setUnsaveConfirmOpen] = useState(false)

  useEffect(() => {
    if (!loading && course && !hasCompletedTour(COURSE_TREE_TOUR_ID)) {
      start(COURSE_TREE_TOUR_ID, courseTreeTourSteps)
    }
  }, [loading, course, start])

  function handleAccess({ visibility, visibility_locked }: CourseSummary) {
    setCourse(
      (current) => current && { ...current, visibility, visibility_locked },
    )
  }

  async function handleSaveCourse() {
    if (!course) return
    setSaveError(null)
    setSavingCourse(true)
    try {
      await saveCourse(course.id)
      setCourse({ ...course, saved: true })
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "We couldn't save this course. Try again.",
      )
    } finally {
      setSavingCourse(false)
    }
  }

  async function handleUnsaveCourse() {
    if (!course) return
    setSaveError(null)
    setSavingCourse(true)
    try {
      await unsaveCourse(course.id)
      resetProgress()
      setCourse({ ...course, saved: false })
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "We couldn't remove this course. Try again.",
      )
    } finally {
      setSavingCourse(false)
      setUnsaveConfirmOpen(false)
    }
  }

  if (notFound) {
    return <CourseNotFound />
  }

  if (error) {
    return <LoadError message={error} onRetry={refetch} />
  }

  if (loading || !course || progressLoading) {
    return (
      <Center py={80}>
        <Loader />
      </Center>
    )
  }

  const isOwner =
    session.data != null && session.data.user.id === course.owner_user_id
  const isSignedIn = !session.isPending && session.data != null

  const completed = countCompletedLessons(completedLessonIds, course)
  const total = countTotalLessons(course)
  const nextUnit = course.units.find(
    (unit) => !isUnitComplete(completedLessonIds, unit),
  )
  const reading = { completed_count: completed, lesson_count: total }
  const lessonsBefore = course.units.map((_, index) =>
    course.units
      .slice(0, index)
      .reduce((count, unit) => count + unit.lessons.length, 0),
  )

  return (
    <div className={classes.page}>
      <div className={classes.side}>
        <div className={classes.cover}>
          <BookCover
            title={course.title}
            cover={course.cover}
            bookmark={bookmarkLength(completed, total)}
          />
        </div>
        {isOwner && (
          <Link to={`/courses/${course.id}/cover`} className={classes.text}>
            Change the cover
          </Link>
        )}
      </div>

      <div className={classes.body}>
        <Stack gap="md" align="flex-start">
          <Title order={1} className={classes.title}>
            {course.title}
          </Title>
          {(course.author || isOwner) && (
            <div className={classes.author}>
              {course.author && <AuthorName author={course.author} />}
              {isOwner && (
                <button
                  type="button"
                  className={classes.text}
                  onClick={() => setRenaming(true)}
                >
                  {course.author ? 'Change name' : 'Add your name'}
                </button>
              )}
            </div>
          )}
          <CoursePrivacy
            course={course}
            isOwner={isOwner}
            onChanged={handleAccess}
          />
          <p className={`soft ${classes.progress}`} data-tour="course-progress">
            {course.saved
              ? completed === 0
                ? `${total} lesson${total === 1 ? '' : 's'} to read`
                : `${completed} of ${total} lessons read`
              : `${total} lesson${total === 1 ? '' : 's'}`}
          </p>

          {!course.saved && (
            <Text className="soft">
              {isSignedIn
                ? "Save it and we'll add it to your shelf and keep your place."
                : "You'll need an account so we can keep your place."}
            </Text>
          )}
          <Group gap="sm">
            {course.saved ? (
              <Button
                component={Link}
                to={`/courses/${course.id}/units/${encodeURIComponent((nextUnit ?? course.units[0]).id)}`}
                size="lg"
                miw={220}
              >
                {readAction(reading)}
              </Button>
            ) : isSignedIn ? (
              <Button
                size="lg"
                loading={savingCourse}
                onClick={() => void handleSaveCourse()}
              >
                Save to My Courses
              </Button>
            ) : (
              <Button
                size="lg"
                component={Link}
                to="/sign-in"
                onClick={() => saveReturnPath(`/courses/${course.id}`)}
              >
                Sign in to start reading
              </Button>
            )}
            {/* A locked course has nobody to share it with. */}
            {(course.visibility !== 'private' || course.can_set_visibility) && (
              <ShareCourse course={course} onOpened={handleAccess} />
            )}
          </Group>
          {saveError && (
            <Text c="red.3" role="alert">
              {saveError}
            </Text>
          )}
        </Stack>

        <Stack data-tour="course-units" gap={0} className={classes.contents}>
          <Title order={2}>What's inside</Title>
          {course.units.map((unit, unitIndex) => {
            const unlocked =
              course.saved &&
              isUnitUnlocked(completedLessonIds, course, unitIndex)
            const heading = (
              <h3 className={classes.unitTitle}>
                {unlocked ? (
                  <Link
                    to={`/courses/${course.id}/units/${encodeURIComponent(unit.id)}`}
                  >
                    {unit.title}
                  </Link>
                ) : (
                  unit.title
                )}
              </h3>
            )
            return (
              <section key={unit.id} className={classes.unit}>
                {heading}
                {course.saved && !unlocked && (
                  <p className="soft">
                    <LockIcon size={16} weight="fill" /> Finish the unit before
                    this to open it
                  </p>
                )}
                <ol start={lessonsBefore[unitIndex] + 1}>
                  {unit.lessons.map((lesson, lessonIndex) => {
                    const done = isLessonComplete(completedLessonIds, lesson.id)
                    return (
                      <li key={lesson.id} data-done={done || undefined}>
                        <span>
                          {lessonsBefore[unitIndex] + lessonIndex + 1}
                        </span>
                        <span>{lesson.title}</span>
                        {done && (
                          <CheckIcon
                            size={18}
                            weight="bold"
                            aria-label="Read"
                          />
                        )}
                      </li>
                    )
                  })}
                </ol>
              </section>
            )
          })}
        </Stack>

        <div data-tour="course-tags">
          {isOwner ? (
            <TagEditor
              courseId={course.id}
              tags={course.tags}
              onSaved={(tags) => setCourse({ ...course, tags })}
            />
          ) : course.tags.length > 0 ? (
            <Text className="soft">Tags: {course.tags.join(', ')}</Text>
          ) : null}
        </div>

        <Group gap="sm">
          {isOwner && (
            <Button
              component={Link}
              to={`/courses/${course.id}/edit`}
              variant="outline"
              color="gray.3"
            >
              Edit course
            </Button>
          )}
          <Button
            data-tour="course-download"
            variant="outline"
            color="gray.3"
            onClick={() => downloadCourseJson(course)}
          >
            Download
          </Button>
          {course.saved && !isOwner && (
            <Button
              variant="outline"
              color="gray.3"
              onClick={() => setUnsaveConfirmOpen(true)}
            >
              Remove from My Courses
            </Button>
          )}
          {isOwner && (
            <DeleteCourse course={course} onDeleted={() => navigate('/')} />
          )}
          <button
            type="button"
            className={classes.text}
            onClick={() => start(COURSE_TREE_TOUR_ID, courseTreeTourSteps)}
          >
            Show me around
          </button>
        </Group>
      </div>

      {renaming && (
        <ChangeNameModal
          name={course.author?.name ?? ''}
          onClose={() => setRenaming(false)}
          onRenamed={(author) => {
            setCourse({ ...course, author })
            setRenaming(false)
          }}
        />
      )}
      <UnsaveCourseModal
        opened={unsaveConfirmOpen}
        courseTitle={course.title}
        working={savingCourse}
        onCancel={() => setUnsaveConfirmOpen(false)}
        onConfirm={() => void handleUnsaveCourse()}
      />
    </div>
  )
}
