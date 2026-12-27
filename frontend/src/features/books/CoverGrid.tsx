import type { ReactNode } from 'react'
import { ActionIcon, Skeleton } from '@mantine/core'
import { LinkIcon, LockIcon } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import type { CourseAuthor, CourseSummary } from '../../lib/api'
import AuthorName from '../course-catalog/AuthorName'
import { accessLabel } from '../course-catalog/visibility'
import BookCover from './BookCover'
import classes from './CoverGrid.module.css'

export function CoverGrid({ children }: { children: ReactNode }) {
  return <ul className={classes.grid}>{children}</ul>
}

/** One course, cover out. The cover and the words are a single link. */
export function CoverTile({
  course,
  meta,
  author,
  mine = false,
  bookmark,
  action,
  onTagClick,
}: {
  course: CourseSummary
  meta: string
  /** Shown under `meta`, where whose course it is matters. */
  author?: CourseAuthor | null
  mine?: boolean
  bookmark?: number | null
  action?: ReactNode
  onTagClick?: (tag: string) => void
}) {
  // Only its author gets to see one that isn't public, or people with the link.
  const shared = course.visibility === 'public' ? null : accessLabel(course)
  const SharedIcon = course.visibility === 'link' ? LinkIcon : LockIcon
  return (
    <li className={classes.tile}>
      <Link
        to={`/courses/${course.id}`}
        className={classes.link}
        aria-label={`${course.title}, ${meta}${shared ? `, ${shared.toLowerCase()}` : ''}`}
        title={course.title}
      >
        <BookCover
          title={course.title}
          cover={course.cover}
          bookmark={bookmark}
        />
      </Link>
      <div className={classes.foot}>
        <div className={classes.about}>
          <span className="soft">{meta}</span>
          {shared && (
            <span className="soft">
              <SharedIcon size={14} weight="bold" aria-hidden="true" /> {shared}
            </span>
          )}
          {(author || mine) && <AuthorName author={author} isYou={mine} />}
        </div>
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
