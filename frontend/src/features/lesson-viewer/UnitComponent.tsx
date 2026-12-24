import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Select } from '@mantine/core'
import { CheckIcon, LockIcon } from '@phosphor-icons/react'
import type { CourseDetail } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import {
  countCompletedLessons,
  countTotalLessons,
  isCourseComplete,
  isLessonComplete,
  isLessonUnlocked,
  resumeLessonIndex,
} from '../../helpers/progress'
import BookCover from '../books/BookCover'
import { bookmarkLength } from '../books/cover'
import LessonComponent from './LessonComponent'
import classes from './Lesson.module.css'

interface UnitComponentProps {
  course: CourseDetail
  unitIndex: number
  completedLessonIds: Set<string>
  markLessonComplete: (lessonId: string) => void
}

export default function UnitComponent({
  course,
  unitIndex,
  completedLessonIds,
  markLessonComplete,
}: UnitComponentProps) {
  const unit = course.units[unitIndex]
  const navigate = useNavigate()

  const session = useAuthSession()
  const isOwner =
    session.data != null && session.data.user.id === course.owner_user_id

  const [activeLessonIndex, setActiveLessonIndex] = useState(() =>
    resumeLessonIndex(completedLessonIds, unit),
  )
  const activeLesson = unit.lessons[activeLessonIndex]
  const lessonsBefore = course.units
    .slice(0, unitIndex)
    .reduce((count, { lessons }) => count + lessons.length, 0)
  const completed = countCompletedLessons(completedLessonIds, course)
  const total = countTotalLessons(course)

  const nextUnit = course.units[unitIndex + 1]
  const isLastLessonInUnit = activeLessonIndex === unit.lessons.length - 1
  const finishesCourse = isCourseComplete(
    new Set([...completedLessonIds, activeLesson.id]),
    course,
  )
  const coursePath = `/courses/${course.id}`
  const editPath = `${coursePath}/edit?lesson=${encodeURIComponent(activeLesson.id)}`

  function openLesson(index: number) {
    if (isLessonUnlocked(completedLessonIds, unit, index)) {
      setActiveLessonIndex(index)
    }
  }

  function goToNextLesson() {
    setActiveLessonIndex((current) =>
      current < unit.lessons.length - 1 ? current + 1 : current,
    )
    window.scrollTo({ top: 0 })
  }

  function goToNextUnit() {
    if (nextUnit) {
      navigate(`${coursePath}/units/${encodeURIComponent(nextUnit.id)}`)
      window.scrollTo({ top: 0 })
    }
  }

  const nextAction = isLastLessonInUnit
    ? nextUnit
      ? { label: `Next unit: ${nextUnit.title}`, onClick: goToNextUnit }
      : null
    : {
        label: `Next lesson: ${unit.lessons[activeLessonIndex + 1].title}`,
        onClick: goToNextLesson,
      }

  return (
    <div className={classes.layout}>
      <aside className={classes.side}>
        <Link to={coursePath} aria-label={`Contents of ${course.title}`}>
          <BookCover
            title={course.title}
            cover={course.cover}
            bookmark={bookmarkLength(completed, total)}
          />
        </Link>
        <p>
          {completed} of {total} lessons read
        </p>
        <p>{unit.title}</p>
        <ol>
          {unit.lessons.map((lesson, index) => {
            const complete = isLessonComplete(completedLessonIds, lesson.id)
            const unlocked = isLessonUnlocked(completedLessonIds, unit, index)
            return (
              <li key={lesson.id}>
                <button
                  type="button"
                  aria-current={index === activeLessonIndex || undefined}
                  disabled={!unlocked}
                  onClick={() => openLesson(index)}
                >
                  <span>{lessonsBefore + index + 1}</span>
                  <span>{lesson.title}</span>
                  {complete ? (
                    <CheckIcon size={16} weight="bold" aria-label="Read" />
                  ) : unlocked ? null : (
                    <LockIcon size={15} weight="fill" aria-label="Locked" />
                  )}
                </button>
              </li>
            )
          })}
        </ol>
        {isOwner && (
          <Link to={editPath} className={classes.edit}>
            Edit this lesson
          </Link>
        )}
      </aside>

      <div className={classes.top}>
        <Link to={coursePath}>{course.title}</Link>
        {isOwner && <Link to={editPath}>Edit this lesson</Link>}
        <Select
          className={classes.pick}
          aria-label={`Lesson ${activeLessonIndex + 1} of ${unit.lessons.length} in ${unit.title}`}
          allowDeselect={false}
          value={String(activeLessonIndex)}
          onChange={(value) => openLesson(Number(value))}
          data={unit.lessons.map((lesson, index) => ({
            value: String(index),
            label: `${isLessonComplete(completedLessonIds, lesson.id) ? '✓ ' : ''}${lessonsBefore + index + 1}. ${lesson.title}`,
            disabled: !isLessonUnlocked(completedLessonIds, unit, index),
          }))}
        />
      </div>

      <LessonComponent
        key={activeLesson.id}
        lesson={activeLesson}
        number={lessonsBefore + activeLessonIndex + 1}
        alreadyComplete={isLessonComplete(completedLessonIds, activeLesson.id)}
        onComplete={() => markLessonComplete(activeLesson.id)}
        nextAction={nextAction}
        finishesCourse={finishesCourse}
        onLeave={() => navigate(coursePath)}
      />
    </div>
  )
}
