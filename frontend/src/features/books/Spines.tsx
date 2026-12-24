import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { Button } from '@mantine/core'
import { Link } from 'react-router-dom'
import type { ShelfBook } from '../../lib/api'
import BookCover from './BookCover'
import { Stamp } from './Logo'
import { bookmarkLength, coverStyle, splitTitle } from './cover'
import {
  packShelves,
  progressText,
  readAction,
  readPath,
  spineHeight,
  spineTitleSize,
  spineWidth,
} from './shelf'
import classes from './Spines.module.css'

const widthOf = (book: ShelfBook) => spineWidth(book.lesson_count)

function Spine({
  book,
  labelRight,
  onPull,
}: {
  book: ShelfBook
  labelRight: boolean
  onPull: () => void
}) {
  const { main } = splitTitle(book.title)
  const read = book.completed_count / Math.max(1, book.lesson_count)
  return (
    <button
      type="button"
      data-spine={book.id}
      className={classes.spine}
      onClick={onPull}
      aria-label={`${book.title}, ${progressText(book)}. Take it off the shelf`}
      style={{
        ...coverStyle(book.cover),
        flexBasis: widthOf(book),
        height: spineHeight(book.id),
      }}
    >
      <span
        className={classes.label}
        data-right={labelRight || undefined}
        aria-hidden="true"
      >
        <b>{book.title}</b>
        <br />
        {progressText(book)}
      </span>
      {/* Only this part moves. If the button itself did, it would slide out
          from under the pointer and back, over and over. */}
      <span className={classes.body} aria-hidden="true">
        {book.completed_count > 0 && (
          <span
            className={classes.bookmark}
            style={
              { '--hang': `${16 + 30 * Math.min(1, read)}px` } as CSSProperties
            }
          />
        )}
        <span className={classes.back}>
          <span
            className={classes.title}
            style={{ fontSize: spineTitleSize(main) }}
          >
            {main}
          </span>
          <Stamp className={classes.stamp} />
        </span>
      </span>
    </button>
  )
}

function PulledOut({
  book,
  room,
  onDisplay,
  onPutBack,
}: {
  book: ShelfBook
  room: number
  onDisplay: () => void
  onPutBack: () => void
}) {
  const read = useRef<HTMLAnchorElement>(null)

  // The spine they pressed is gone, so the keyboard goes where it leads.
  useEffect(() => {
    read.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div
      className={classes.out}
      role="group"
      aria-label={book.title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onPutBack()
      }}
    >
      <Link
        to={`/courses/${book.id}`}
        aria-label={`Open ${book.title}`}
        className={classes.outCover}
      >
        <BookCover
          title={book.title}
          cover={book.cover}
          bookmark={bookmarkLength(book.completed_count, book.lesson_count)}
        />
      </Link>
      <div className={classes.outText}>
        <p className={classes.outProgress}>{progressText(book)}</p>
        <p className={classes.next}>
          {book.next_lesson
            ? `Next up: ${book.next_lesson.title}`
            : 'You finished this one.'}
        </p>
        <Button component={Link} to={readPath(book)} ref={read} fullWidth>
          {readAction(book)}
        </Button>
        {room > 0 || book.displayed_at ? (
          <Button
            variant="outline"
            color="gray.3"
            onClick={onDisplay}
            fullWidth
          >
            {book.displayed_at ? 'Take it off display' : 'Put on display'}
          </Button>
        ) : (
          <p className={classes.next}>
            Your display is full. Put one back to make room.
          </p>
        )}
        <Button variant="outline" color="gray.3" onClick={onPutBack} fullWidth>
          Put it back
        </Button>
      </div>
    </div>
  )
}

/** Books with their spines out, on as many shelves as they need. */
export default function Spines({
  books,
  room,
  onDisplay,
}: {
  books: ShelfBook[]
  room: number
  onDisplay: (book: ShelfBook, on: boolean) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState(0)
  const [pulledId, setPulledId] = useState<string | null>(null)

  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    // Leaves out the padding at the ends of a shelf.
    const measure = () => setAvailable(element.clientWidth - 52)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  function putBack(id: string) {
    setPulledId(null)
    // After the spine is on the page again.
    requestAnimationFrame(() => {
      root.current
        ?.querySelector<HTMLElement>(`[data-spine="${CSS.escape(id)}"]`)
        ?.focus({ preventScroll: true })
    })
  }

  const shelves = available > 0 ? packShelves(books, available, widthOf) : []

  return (
    <div ref={root}>
      {shelves.map((shelf) => {
        let offset = 0
        return (
          <div key={shelf[0].id} className={classes.shelf}>
            <div className={classes.row}>
              {shelf.map((book) => {
                const labelRight = offset > available / 2
                offset += widthOf(book) + 3
                return book.id === pulledId ? (
                  <PulledOut
                    key={book.id}
                    book={book}
                    room={room}
                    onDisplay={() => {
                      setPulledId(null)
                      onDisplay(book, !book.displayed_at)
                    }}
                    onPutBack={() => putBack(book.id)}
                  />
                ) : (
                  <Spine
                    key={book.id}
                    book={book}
                    labelRight={labelRight}
                    onPull={() => setPulledId(book.id)}
                  />
                )
              })}
            </div>
            <div className={classes.ledge} />
          </div>
        )
      })}
    </div>
  )
}
