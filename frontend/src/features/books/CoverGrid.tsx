import type { ReactNode } from 'react'
import { ActionIcon, Skeleton } from '@mantine/core'
import { Link } from 'react-router-dom'
import type { CourseSummary } from '../../lib/api'
import BookCover from './BookCover'
import classes from './CoverGrid.module.css'

export function CoverGrid({ children }: { children: ReactNode }) {
  return <ul className={classes.grid}>{children}</ul>
}

/** One course, cover out. The cover and the words are a single link. */
export function CoverTile({
  course,
  meta,
  bookmark,
  action,
  onTagClick,
}: {
  course: CourseSummary
  meta: string
  bookmark?: number | null
  action?: ReactNode
  onTagClick?: (tag: string) => void
}) {
  return (
    <li className={classes.tile}>
      <Link
        to={`/courses/${course.id}`}
        className={classes.link}
        aria-label={`${course.title}, ${meta}`}
        title={course.title}
      >
        <BookCover
          title={course.title}
          cover={course.cover}
          bookmark={bookmark}
        />
      </Link>
      <div className={classes.foot}>
        <span className="soft">{meta}</span>
        {action}
      </div>
      {onTagClick && course.tags.length > 0 && (
        <div className={classes.tags}>
          {course.tags.slice(0, 3).map((tag) => (
            <button key={tag} type="button" onClick={() => onTagClick(tag)}>
              {tag}
            </button>
          ))}
        </div>
      )}
    </li>
  )
}

export function TileButton({
  label,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <ActionIcon
      variant="transparent"
      color="white"
      size={44}
      className={classes.action}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </ActionIcon>
  )
}

export function CoverGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <CoverGrid>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className={classes.tile} aria-hidden="true">
          <Skeleton style={{ aspectRatio: '1 / 1.56' }} />
          <Skeleton height={15} width="60%" mt={12} />
        </li>
      ))}
    </CoverGrid>
  )
}
