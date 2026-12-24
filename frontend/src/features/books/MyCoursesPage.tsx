import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Anchor,
  Button,
  Center,
  Loader,
  SegmentedControl,
  Text,
  Title,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { StarIcon } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { useShelf } from '../../hooks/useShelf'
import { ApiError, type ShelfBook } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import CourseFilters, {
  isFiltering,
  useCourseFilters,
} from '../course-catalog/CourseFilters'
import MoreCourses from '../course-catalog/MoreCourses'
import LoadError from '../layout/LoadError'
import { hasCompletedTour, useTour, type TourStep } from '../tour/TourContext'
import BookCover from './BookCover'
import { CoverGrid, CoverTile, TileButton } from './CoverGrid'
import Spines from './Spines'
import { bookmarkLength } from './cover'
import {
  SPINES_FROM,
  arrangeShelf,
  matchesFilter,
  progressText,
  readAction,
  readPath,
  storeView,
  storedView,
  type ShelfView,
} from './shelf'
import classes from './MyCoursesPage.module.css'

const TOUR_ID = 'course-list'

const tourSteps: TourStep[] = [
  {
    target: '[data-tour="course-grid"]',
    title: 'Your courses live here',
    content: 'Everything you make or save shows up on this page.',
  },
  {
    target: '[data-tour="course-detail"]',
    title: 'Pick up where you left off',
    content: 'The one you read last is always out and ready.',
  },
  {
    target: '[data-tour="search-course-list"]',
    title: 'Find a course',
    content: 'Search by title, or tap a tag to see everything like it.',
  },
  {
    target: '[data-tour="course-upload"]',
    title: 'Bring your own',
    content: 'Already have a course file? Add it here.',
  },
  {
    target: '[data-tour="course-generate"]',
    title: 'Make a new one',
    content:
      "Tell us what you want to learn and we'll write the course. You get a free one every day.",
  },
]

const bookmarkOf = (book: ShelfBook) =>
  bookmarkLength(book.completed_count, book.lesson_count)

function RecentBook({
  book,
  onPutBack,
}: {
  book: ShelfBook
  onPutBack: () => void
}) {
  const started = book.completed_count > 0
  return (
    <div className={classes.recent} data-tour="course-detail">
      <Link
        to={`/courses/${book.id}`}
        aria-label={`Open ${book.title}`}
        className={classes.recentCover}
      >
        <BookCover
          title={book.title}
          cover={book.cover}
          bookmark={bookmarkOf(book)}
        />
      </Link>
      <p className={classes.count}>
        <b>{started ? book.completed_count : book.lesson_count}</b>
        <span className="soft">
          {started
            ? `of ${book.lesson_count} lessons read`
            : `lesson${book.lesson_count === 1 ? '' : 's'} to read`}
        </span>
      </p>
      <div className={classes.recentText}>
        <p className={`soft ${classes.wideOnly}`}>{progressText(book)}</p>
        <h1 className={classes.leftOff}>
          {!book.next_lesson
            ? `You finished "${book.title}"`
            : started
              ? `You left off at "${book.next_lesson.title}"`
              : `First up: "${book.next_lesson.title}"`}
        </h1>
        <Button component={Link} to={readPath(book)} size="lg" fullWidth>
          {readAction(book)}
        </Button>
        {book.displayed_at && (
          <p className="soft">
            One of your favorites.{' '}
            <button type="button" className={classes.text} onClick={onPutBack}>
              Take it off display
            </button>
          </p>
        )}
      </div>
    </div>
  )
}

function DisplayedBook({
  book,
  onPutBack,
}: {
  book: ShelfBook
  onPutBack: () => void
}) {
  return (
    <li className={classes.shown} data-displayed={book.id}>
      <div className={classes.shownTop}>
        <span className="soft">{progressText(book)}</span>
        <button
          type="button"
          className={classes.text}
          onClick={onPutBack}
          aria-label={`Put ${book.title} back on the shelf`}
        >
          Put back
        </button>
      </div>
      <Link
        to={`/courses/${book.id}`}
        aria-label={`Open ${book.title}`}
        className={classes.shownCover}
      >
        <BookCover
          title={book.title}
          cover={book.cover}
          bookmark={bookmarkOf(book)}
        />
      </Link>
    </li>
  )
}

export default function MyCoursesPage() {
  const userId = useAuthSession().data?.user.id
  const { shelf, error, refetch, display } = useShelf(userId)
  const { filter, setFilter, search } = useCourseFilters()
  const [view, setView] = useState<ShelfView | null>(storedView)
  const [message, setMessage] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  // Spines need a wide page. The first paint has to know, or they flicker.
  const wide =
    useMediaQuery('(min-width: 62em)', undefined, {
      getInitialValueInEffect: false,
    }) ?? false
  const root = useRef<HTMLDivElement>(null)
  const { start } = useTour()
  const loaded = shelf !== null

  useEffect(() => {
    if (loaded && !hasCompletedTour(TOUR_ID)) start(TOUR_ID, tourSteps)
  }, [loaded, start])

  const changeDisplay = useCallback(
    async (book: ShelfBook, on: boolean) => {
      setSaveError(null)
      const saving = display(book.id, on)
      setMessage(
        on
          ? `${book.title} is on display.`
          : `${book.title} is back on the shelf.`,
      )
      // The button they pressed left with the book, so follow the book.
      requestAnimationFrame(() => {
        const id = CSS.escape(book.id)
        root.current
          ?.querySelector<HTMLElement>(
            on
              ? `[data-displayed="${id}"] a`
              : `[data-spine="${id}"], [data-tile="${id}"] button`,
          )
          ?.focus({ preventScroll: true })
      })
      try {
        await saving
      } catch (err) {
        setMessage(null)
        setSaveError(
          err instanceof ApiError
            ? err.message
            : "That didn't save. Check your connection and try again.",
        )
      }
    },
    [display],
  )

  if (error && !shelf) {
    return <LoadError message={error} onRetry={() => void refetch()} />
  }
  if (!shelf) {
    return (
      <Center py={80}>
        <Loader aria-label="Loading your courses" />
      </Center>
    )
  }

  const { books, display_limit: limit } = shelf
  const { recent, display: shown, rest, room } = arrangeShelf(books, limit)
  const filtering = isFiltering(filter)
  // A search covers every book, the ones on display too.
  const onShelf = filtering
    ? books.filter((book) => matchesFilter(book, { ...filter, q: search }))
    : rest
  const activeView = view ?? (books.length >= SPINES_FROM ? 'spines' : 'covers')
  const asSpines = wide && activeView === 'spines'
  // With one or two books there is nothing left to search or sort through.
  const showShelf = rest.length > 0 || filtering

  return (
    <div className={classes.page} ref={root}>
      <p className={classes.announce} role="status">
        {message}
      </p>

      <div data-tour="course-grid">
        {recent ? (
          <section aria-label="On display">
            <div className={classes.top}>
              <RecentBook
                book={recent}
                onPutBack={() => void changeDisplay(recent, false)}
              />
              {(shown.length > 0 || (wide && room > 0 && rest.length > 0)) && (
                <div className={classes.favorites}>
                  <Title order={2} className={classes.narrowOnly}>
                    On display
                  </Title>
                  <ul className={classes.shownList}>
                    {shown.map((book) => (
                      <DisplayedBook
                        key={book.id}
                        book={book}
                        onPutBack={() => void changeDisplay(book, false)}
                      />
                    ))}
                    {room > 0 && rest.length > 0 && (
                      <li className={classes.room}>
                        Room for a favorite. Pick one from your shelf.
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
            <div className={classes.ledge} />
          </section>
        ) : (
          <section className={classes.empty}>
            <Title order={1}>Nothing on your shelf yet</Title>
            <Text size="lg" className="soft">
              Make your first course, or save one you like from below.
            </Text>
          </section>
        )}
      </div>

      {saveError && (
        <Text c="red.3" role="alert" mt="lg">
          {saveError}
        </Text>
      )}

      <section aria-labelledby="your-shelf" className={classes.shelf}>
        <div className={classes.heading}>
          <Title order={2} id="your-shelf" className={classes.shelfTitle}>
            {recent ? 'Your shelf' : 'Get started'}
          </Title>
          <Button
            data-tour="course-generate"
            component={Link}
            to="/courses/generate"
          >
            Make a course
          </Button>
          <Button
            data-tour="course-upload"
            component={Link}
            to="/courses/new"
            variant="outline"
            color="gray.3"
          >
            Upload
          </Button>
          <button
            type="button"
            className={classes.text}
            onClick={() => start(TOUR_ID, tourSteps)}
          >
            Show me around
          </button>
        </div>
        <div className={classes.tools}>
          <CourseFilters filter={filter} setFilter={setFilter} />
          {wide && showShelf && (
            <SegmentedControl
              aria-label="How to show your courses"
              value={activeView}
              onChange={(value) => {
                setView(value as ShelfView)
                storeView(value as ShelfView)
              }}
              data={[
                { label: 'Spines', value: 'spines' },
                { label: 'Covers', value: 'covers' },
              ]}
            />
          )}
        </div>

        {showShelf && onShelf.length === 0 && (
          <Text className="soft">Nothing of yours matches that.</Text>
        )}
        {onShelf.length > 0 &&
          (asSpines ? (
            <Spines
              books={onShelf}
              room={room}
              onDisplay={(book) => void changeDisplay(book, true)}
            />
          ) : (
            <CoverGrid>
              {onShelf.map((book) => (
                <CoverTile
                  key={book.id}
                  course={book}
                  meta={progressText(book)}
                  bookmark={bookmarkOf(book)}
                  onTagClick={(tag) => setFilter({ ...filter, tag })}
                  action={
                    (book.displayed_at || room > 0) && (
                      <span data-tile={book.id}>
                        <TileButton
                          label={
                            book.displayed_at
                              ? `Take ${book.title} off display`
                              : `Put ${book.title} on display`
                          }
                          onClick={() =>
                            void changeDisplay(book, !book.displayed_at)
                          }
                        >
                          <StarIcon
                            size={22}
                            weight={book.displayed_at ? 'fill' : 'regular'}
                          />
                        </TileButton>
                      </span>
                    )
                  }
                />
              ))}
            </CoverGrid>
          ))}
        {!asSpines && rest.length > 0 && room === 0 && !filtering && (
          <Text className="soft" mt="lg">
            Your display is full. Put one back to make room.
          </Text>
        )}
      </section>

      <MoreCourses
        filter={{ ...filter, q: search }}
        onTagClick={(tag) => setFilter({ ...filter, tag })}
        onSaved={() => void refetch()}
        seeAll={
          <Anchor component={Link} to="/explore" c="inherit" fw={700}>
            See all
          </Anchor>
        }
      />
    </div>
  )
}
