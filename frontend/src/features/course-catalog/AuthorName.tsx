import { SealCheckIcon } from '@phosphor-icons/react'
import type { CourseAuthor } from '../../lib/api'
import classes from './AuthorName.module.css'

/** "by Ada", with a badge when the course comes from the people behind builp. */
export default function AuthorName({
  author,
  isYou = false,
}: {
  author?: CourseAuthor | null
  isYou?: boolean
}) {
  return (
    <span className={classes.author}>
      <span className={classes.name}>by {isYou ? 'you' : author?.name}</span>
      {author?.verified && (
        <span className={classes.badge} title="Verified: made by builp">
          <SealCheckIcon size={18} weight="fill" aria-label="Verified" />
        </span>
      )}
    </span>
  )
}
