import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { CourseDetail } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import {
  Anchor,
  Container,
  Group,
  Select,
  Stack,
  Stepper,
  Title,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { CheckCircleIcon, LockIcon } from '@phosphor-icons/react'
import LessonComponent from './LessonComponent'
import {
  isCourseComplete,
  isLessonComplete,
  isLessonUnlocked,
  resumeLessonIndex,
} from '../../helpers/progress'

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
  const isOwner = session.data?.user.id === course.owner_user_id
  const compact = useMediaQuery('(max-width: 48em)') ?? false

  const [activeLessonIndex, setActiveLessonIndex] = useState(() =>
    resumeLessonIndex(completedLessonIds, unit),
  )
  const activeLesson = unit.lessons[activeLessonIndex]

  const nextUnit = course.units[unitIndex + 1]
  const isLastLessonInUnit = activeLessonIndex === unit.lessons.length - 1
  const finishesCourse = isCourseComplete(
    new Set([...completedLessonIds, activeLesson.id]),
    course,
  )

  function handleStepClick(index: number) {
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
      navigate(`/courses/${course.id}/units/${nextUnit.id}`)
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
    <Container size="lg" py={{ base: 'md', sm: 'xl' }}>
      <Stack gap="lg">
        <Stack gap={4}>
          <Group justify="space-between">
            <Anchor component={Link} to={`/courses/${course.id}`} size="sm">
              ← {course.title}
            </Anchor>
            {isOwner && (
              <Anchor
                component={Link}
                to={`/courses/${course.id}/edit?lesson=${encodeURIComponent(activeLesson.id)}`}
                size="sm"
              >
                Edit this lesson
              </Anchor>
            )}
          </Group>
          <Title order={1}>{unit.title}</Title>
        </Stack>

        {compact ? (
          // A row of steps does not fit a phone.
          <Select
            label={`Lesson ${activeLessonIndex + 1} of ${unit.lessons.length}`}
            allowDeselect={false}
            value={String(activeLessonIndex)}
            onChange={(value) => handleStepClick(Number(value))}
            data={unit.lessons.map((lesson, index) => ({
              value: String(index),
              label: `${isLessonComplete(completedLessonIds, lesson.id) ? '✓ ' : ''}${lesson.title}`,
              disabled: !isLessonUnlocked(completedLessonIds, unit, index),
            }))}
          />
        ) : (
          <Stepper active={activeLessonIndex} onStepClick={handleStepClick}>
            {unit.lessons.map((lesson, index) => {
              const unlocked = isLessonUnlocked(completedLessonIds, unit, index)
              const complete = isLessonComplete(completedLessonIds, lesson.id)
              // Complete means finished, not merely to the left of the
              // open lesson, so the same icon is used in both places.
              const icon = complete ? (
                <CheckCircleIcon weight="fill" />
              ) : unlocked ? (
                index + 1
              ) : (
                <LockIcon size={16} />
              )
              return (
                <Stepper.Step
                  key={lesson.id}
                  label={lesson.title}
                  allowStepSelect={unlocked}
                  icon={icon}
                  completedIcon={icon}
                  color={complete ? 'green' : undefined}
                />
              )
            })}
          </Stepper>
        )}

        <LessonComponent
          key={activeLesson.id}
          lesson={activeLesson}
          alreadyComplete={isLessonComplete(
            completedLessonIds,
            activeLesson.id,
          )}
          onComplete={() => markLessonComplete(activeLesson.id)}
          nextAction={nextAction}
          finishesCourse={finishesCourse}
        />
      </Stack>
    </Container>
  )
}
