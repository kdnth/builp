import { useCallback, useEffect, useState, useRef } from 'react'
import { Button, Menu } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { CaretDownIcon } from '@phosphor-icons/react'
import type { Lesson } from '../../types/lesson'
import type { LessonView } from '../../types/lessonView'
import { isInteractivePractice } from '../../helpers/typeGuards'
import { lessonPages } from '../../helpers/lessonPages'
import { lessonSpreads } from '../../helpers/spreads'
import { loadPlace, savePlace } from '../../helpers/readingPlace'
import { useReaderKey } from '../../hooks/useReaderKey'
import LessonViewRenderer from './LessonViewRenderer'
import classes from './Lesson.module.css'

interface LessonNextAction {
  label: string
  onClick: () => void
}

interface LessonComponentProps {
  lesson: Lesson
  /** Counted from the start of the course. */
  number: number
  alreadyComplete?: boolean
  onComplete?: () => void
  nextAction?: LessonNextAction | null
  finishesCourse?: boolean
  onLeave: () => void
}

export default function LessonComponent({
  lesson,
  number,
  alreadyComplete = false,
  onComplete,
  nextAction,
  finishesCourse,
  onLeave,
}: LessonComponentProps) {
  const pages: LessonView[] = lessonPages(lesson)
  const pageCount = pages.length
  // A page, not a spread, so turning a tablet around keeps the reader's place.
  const placeKey = `${useReaderKey()}:lesson:${lesson.id}`
  const [saved] = useState(() =>
    loadPlace(
      placeKey,
      pages.map((page) => page.id),
    ),
  )
  const [active, setActive] = useState(saved.page)
  const topRef = useRef<HTMLElement>(null)
  const [practiceCompletion, setPracticeCompletion] = useState<
    Record<string, boolean>
  >(() => Object.fromEntries(saved.done.map((id) => [id, true])))
  const wide =
    useMediaQuery('(min-width: 75em)', undefined, {
      getInitialValueInEffect: false,
    }) ?? false
  const spreads = lessonSpreads(pages, wide)
  const spreadIndex = spreads.findIndex((spread) => spread.includes(active))
  const open = spreads[spreadIndex] ?? []
  const finished = active === pageCount

  function goTo(index: number) {
    setActive(Math.min(Math.max(index, 0), pageCount))
    // The buttons are at the bottom, and the next page is read from the top.
    topRef.current?.scrollIntoView({ block: 'start' })
    topRef.current?.focus({ preventScroll: true })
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

  const activeId = pages[active]?.id
  useEffect(() => {
    const done = Object.keys(practiceCompletion)
    savePlace(placeKey, activeId ? { pageId: activeId, done } : null)
  }, [placeKey, activeId, practiceCompletion])

  function isReady(page: LessonView) {
    return (
      alreadyComplete ||
      !isInteractivePractice(page) ||
      practiceCompletion[page.id] === true
    )
  }

  // Without this, opening a later page skips the practices before it.
  function canOpen(index: number) {
    return index <= active || pages.slice(0, index).every(isReady)
  }

  const readyToTurn = open.every((index) => isReady(pages[index]))
  const isLast = spreadIndex === spreads.length - 1
  const where = finished
    ? 'The end'
    : open.length === 2
      ? `Pages ${open[0] + 1} and ${open[1] + 1} of ${pageCount}`
      : `Page ${open[0] + 1} of ${pageCount}`

  const heading =
    active === 0 || open.includes(0) || finished ? (
      <header className={classes.opening}>
        <p>Lesson {number}</p>
        <h1>{lesson.title}</h1>
      </header>
    ) : (
      <header className={classes.running}>
        <h1>
          Lesson {number}: {lesson.title}
        </h1>
      </header>
    )

  return (
    <section
      ref={topRef}
      tabIndex={-1}
      aria-label={`Lesson ${number}: ${lesson.title}`}
      className={classes.book}
      data-spread={open.length === 2 || undefined}
      data-report-detail={
        `Lesson: ${lesson.title}, ` +
        (finished
          ? 'finished'
          : `page ${active + 1} of ${pageCount}: ${pages[active].title}`)
      }
    >
      <span className={classes.ribbon} aria-hidden="true" />
      {finished ? (
        <div className={classes.page}>
          {heading}
          <p className={classes.done} role="status">
            {finishesCourse
              ? "That's the whole course. You did it!"
              : "That's this lesson done. Nice work!"}
          </p>
          <div className={classes.after}>
            {nextAction && (
              <Button
                size="lg"
                onClick={nextAction.onClick}
                h="auto"
                mih={50}
                py={10}
                styles={{ label: { whiteSpace: 'normal' } }}
              >
                {nextAction.label}
              </Button>
            )}
            <Button size="lg" variant="subtle" onClick={onLeave}>
              Back to the contents
            </Button>
          </div>
        </div>
      ) : (
        open.map((index, side) => {
          const page = pages[index]
          return (
            <div key={page.id} className={classes.page}>
              {side === 0 && heading}
              {page.title !== lesson.title && (
                <h2 className={classes.pageTitle}>{page.title}</h2>
              )}
              <LessonViewRenderer
                view={page}
                onInteractivePracticeComplete={handlePracticeComplete}
              />
            </div>
          )
        })
      )}
      <footer className={classes.footer}>
        {!finished && !readyToTurn && (
          <p>Finish everything on this page to keep going.</p>
        )}
        <Button
          variant="outline"
          color="primary"
          onClick={() =>
            goTo(
              finished
                ? spreads[spreads.length - 1][0]
                : spreads[spreadIndex - 1][0],
            )
          }
          disabled={!finished && spreadIndex === 0}
        >
          Back
        </Button>
        <Menu position="top" width={280}>
          <Menu.Target>
            <button type="button" className={classes.where}>
              {where} <CaretDownIcon size={14} weight="bold" />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            {pages.map((page, index) => (
              <Menu.Item
                key={page.id}
                disabled={!canOpen(index)}
                onClick={() => goTo(index)}
                fw={open.includes(index) ? 700 : undefined}
              >
                {index + 1}. {page.title}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        {!finished && (
          <Button
            onClick={() =>
              goTo(isLast ? pageCount : spreads[spreadIndex + 1][0])
            }
            disabled={!readyToTurn}
          >
            {isLast ? 'Finish lesson' : 'Next'}
          </Button>
        )}
      </footer>
    </section>
  )
}
