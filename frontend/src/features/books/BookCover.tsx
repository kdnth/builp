import type { CSSProperties } from 'react'
import type { Cover } from '../../types/cover'
import CoverArt from './coverArt'
import { Stamp } from './Logo'
import { coverStyle, splitTitle, titleSize } from './cover'
import classes from './BookCover.module.css'

interface BookCoverProps {
  title: string
  cover: Cover
  /** A CSS width. The rest of the cover scales with it. */
  width?: string | number
  /** From bookmarkLength(). None when left out. */
  bookmark?: number | null
  className?: string
}

/** A course as a book. Purely visual: whatever links to the course names it. */
export default function BookCover({
  title,
  cover,
  width = '100%',
  bookmark = null,
  className = '',
}: BookCoverProps) {
  const { main, sub } = splitTitle(title)
  return (
    <span
      className={`${classes.book} ${className}`}
      style={{ ...coverStyle(cover), width }}
      aria-hidden="true"
      data-bookmark={bookmark !== null || undefined}
    >
      <span className={classes.front}>
        <span
          className={classes.title}
          style={{ '--size': `${titleSize(main)}cqw` } as CSSProperties}
        >
          {main}
        </span>
        {sub && <span className={classes.sub}>{sub}</span>}
        <svg
          viewBox="-4 -4 208 208"
          className={classes.art}
          preserveAspectRatio="xMinYMax meet"
        >
          <CoverArt art={cover.art} title={title} />
        </svg>
        <Stamp className={classes.stamp} />
      </span>
      {bookmark !== null && (
        <span
          className={classes.bookmark}
          style={{ '--down': bookmark } as CSSProperties}
        />
      )}
    </span>
  )
}
