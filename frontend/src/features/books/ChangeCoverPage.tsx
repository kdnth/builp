import { useState } from 'react'
import { Button, Center, Loader, Text, Title } from '@mantine/core'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useCourse } from '../../hooks/useCourse'
import { ApiError, updateCourseCover } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import { COVER_ARTS, COVER_COLOR_NAMES, type Cover } from '../../types/cover'
import LoadError from '../layout/LoadError'
import BookCover from './BookCover'
import CoverArt, { ART_NAMES } from './coverArt'
import { COVER_COLORS, coverStyle } from './cover'
import classes from './ChangeCoverPage.module.css'

export default function ChangeCoverPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const { course, loading, notFound, error, refetch } = useCourse(courseId)
  const session = useAuthSession()
  const navigate = useNavigate()
  const [picked, setPicked] = useState<Cover | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  if (notFound) return <Navigate to="/" replace />
  if (error) return <LoadError message={error} onRetry={refetch} />
  if (loading || !course || session.isPending) {
    return (
      <Center py={80}>
        <Loader />
      </Center>
    )
  }
  const back = `/courses/${course.id}`
  if (session.data?.user.id !== course.owner_user_id) {
    return <Navigate to={back} replace />
  }

  const { id, title } = course
  const cover = picked ?? course.cover

  async function handleSave() {
    setSaveError(null)
    setSaving(true)
    try {
      await updateCourseCover(id, cover)
      navigate(back)
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "We couldn't save the cover. Check your connection and try again.",
      )
      setSaving(false)
    }
  }

  return (
    <div className={classes.page}>
      <div className={classes.preview}>
        <BookCover title={title} cover={cover} />
      </div>
      <div className={`sheet ${classes.sheet}`}>
        <Title order={1} size="h2">
          Change the cover
        </Title>
        <div role="group" aria-label="Color" className={classes.colors}>
          {COVER_COLOR_NAMES.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={COVER_COLORS[color].name}
              title={COVER_COLORS[color].name}
              aria-pressed={cover.color === color}
              style={coverStyle({ ...cover, color })}
              onClick={() => setPicked({ ...cover, color })}
            />
          ))}
        </div>
        <div
          role="group"
          aria-label="Picture"
          className={classes.arts}
          style={coverStyle(cover)}
        >
          {COVER_ARTS.map((art) => (
            <button
              key={art}
              type="button"
              aria-label={ART_NAMES[art]}
              title={ART_NAMES[art]}
              aria-pressed={cover.art === art}
              onClick={() => setPicked({ ...cover, art })}
            >
              <svg viewBox="-4 -4 208 208" aria-hidden="true">
                <CoverArt art={art} title={title} />
              </svg>
            </button>
          ))}
        </div>
        {saveError && (
          <Text c="red.8" role="alert">
            {saveError}
          </Text>
        )}
        <div className={classes.actions}>
          <Button
            size="lg"
            loading={saving}
            onClick={() => void handleSave()}
            fullWidth
          >
            Use this cover
          </Button>
          <Link to={back}>Keep the old one</Link>
        </div>
      </div>
    </div>
  )
}
