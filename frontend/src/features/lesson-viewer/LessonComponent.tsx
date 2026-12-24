import { useCallback, useEffect, useState, useRef } from 'react'
import type { Lesson } from '../../types/lesson'
import {
  Box,
  Button,
  Group,
  Paper,
  Stack,
  Stepper,
  Text,
  Title,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { ArrowRightIcon } from '@phosphor-icons/react'
import type { LessonView } from '../../types/lessonView'
import {
  isCodePractice,
  isInteractivePractice,
  isWrittenLesson,
} from '../../helpers/typeGuards'
import { lessonPages } from '../../helpers/lessonPages'
import LessonViewRenderer from './LessonViewRenderer'
import ActivityAlert from './ActivityAlert'

interface LessonNextAction {
  label: string
  onClick: () => void
}

interface LessonComponentProps {
  lesson: Lesson
  alreadyComplete?: boolean
  onComplete?: () => void
  nextAction?: LessonNextAction | null
  finishesCourse?: boolean
}

export default function LessonComponent({
  lesson,
  alreadyComplete = false,
  onComplete,
  nextAction,
  finishesCourse,
}: LessonComponentProps) {
  const pages: LessonView[] = lessonPages(lesson)
  const pageCount = pages.length
  const [active, setActive] = useState(0)
  const topRef = useRef<HTMLDivElement>(null)
  const [practiceCompletion, setPracticeCompletion] = useState<
    Record<string, boolean>
  >({})
  function goTo(index: number) {
    setActive(Math.min(Math.max(index, 0), pageCount))
    // The buttons are at the bottom, and the next page is read from the top.
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  const handlePracticeComplete = useCallback(
    (practiceId: string, allComplete: boolean) => {
      // A finished practice stays finished. It reports "not complete" again
      // when the learner goes back to it, because its answers start empty.
      if (!allComplete) return
      setPracticeCompletion((prev) =>
        prev[practiceId] ? prev : { ...prev, [practiceId]: true },
      )
    },
    [],
  )

  useEffect(() => {
    if (active === pageCount) {
      onComplete?.()
    }
  }, [active, pageCount, onComplete])

  const compact = useMediaQuery('(max-width: 48em)') ?? false
  const currentPage = pages[active]
  const isLastPage = active === pageCount - 1

  function isReady(page: LessonView | undefined) {
    return (
      alreadyComplete ||
      page === undefined ||
      !isInteractivePractice(page) ||
      practiceCompletion[page.id] === true
    )
  }

  // Without this, clicking a later step skips the practices before it.
  function canOpen(index: number) {
    return index <= active || pages.slice(0, index).every(isReady)
  }

  function getViewTypeString(view: LessonView) {
    if (isWrittenLesson(view)) {
      return 'Reading'
    } else if (isCodePractice(view)) {
      return 'Coding'
    } else {
      return 'Practice'
    }
  }

  return (
    // Clears the fixed header when scrolled to.
    <Stack
      gap="md"
      ref={topRef}
      style={{ scrollMarginTop: 80 }}
      data-report-detail={
        `Lesson: ${lesson.title}, ` +
        (currentPage
          ? `step ${active + 1} of ${pageCount}: ${currentPage.title}`
          : 'finished')
      }
    >
      <Title order={2}>{lesson.title}</Title>
      {compact && (
        <Text size="sm" c="dimmed">
          {active < pageCount
            ? `Step ${active + 1} of ${pageCount}: ${pages[active].title}`
            : 'Lesson done'}
        </Text>
      )}
      <Stepper
        active={active}
        onStepClick={(index) => canOpen(index) && goTo(index)}
        // Step labels stack into a tall wall of text on a phone.
        styles={compact ? { steps: { display: 'none' } } : undefined}
      >
        {pages.map((page, index) => (
          <Stepper.Step
            key={page.id}
            label={page.title}
            description={getViewTypeString(page)}
            allowStepSelect={canOpen(index)}
          >
            <Box key={page.id} mt="md">
              <LessonViewRenderer
                view={page}
                onInteractivePracticeComplete={handlePracticeComplete}
              />
            </Box>
          </Stepper.Step>
        ))}
        <Stepper.Completed>
          <Paper
            withBorder
            radius="md"
            p={{ base: 'sm', sm: 'lg' }}
            mt="md"
            shadow="sm"
          >
            <Stack gap="md">
              <ActivityAlert
                status="correct"
                message={
                  finishesCourse
                    ? "That's the whole course. You did it!"
                    : "That's this lesson done. Nice work!"
                }
              />
              {nextAction && (
                <Group justify="flex-end">
                  <Button
                    onClick={nextAction.onClick}
                    h="auto"
                    mih={36}
                    py={6}
                    styles={{ label: { whiteSpace: 'normal' } }}
                    rightSection={<ArrowRightIcon size={16} />}
                  >
                    {nextAction.label}
                  </Button>
                </Group>
              )}
            </Stack>
          </Paper>
        </Stepper.Completed>
      </Stepper>
      {!isReady(currentPage) && (
        <Text size="sm" c="dimmed" ta="right">
          Finish everything on this page to keep going.
        </Text>
      )}
      <Group justify="flex-end">
        <Button
          variant="default"
          onClick={() => goTo(active - 1)}
          disabled={active === 0}
        >
          Back
        </Button>
        <Button
          onClick={() => goTo(active + 1)}
          disabled={active === pageCount || !isReady(currentPage)}
        >
          {isLastPage ? 'Finish lesson' : 'Next'}
        </Button>
      </Group>
    </Stack>
  )
}
