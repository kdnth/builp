import { useState } from 'react'
import { Button, Group, Text } from '@mantine/core'
import { GlobeIcon, LockIcon } from '@phosphor-icons/react'
import {
  ApiError,
  setCourseVisibility,
  type CourseDetail,
  type CourseVisibility,
} from '../../lib/api'

/** Who can open the course, and the button to change it. */
export default function CoursePrivacy({
  course,
  isOwner,
  onChanged,
}: {
  course: CourseDetail
  /** Otherwise it's an admin looking. */
  isOwner: boolean
  onChanged: (visibility: CourseVisibility) => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isPrivate = course.visibility === 'private'

  async function toggle() {
    setSaving(true)
    setError(null)
    try {
      const next = isPrivate ? 'public' : 'private'
      onChanged((await setCourseVisibility(course.id, next)).visibility)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "That didn't save. Try again.",
      )
    } finally {
      setSaving(false)
    }
  }

  const Icon = isPrivate ? LockIcon : GlobeIcon
  return (
    <div>
      <Group gap="sm">
        <Group gap={8} wrap="nowrap" role="status">
          <Icon
            size={20}
            weight="bold"
            aria-hidden="true"
            style={{ flex: 'none' }}
          />
          <Text>
            {isPrivate
              ? `Private. Only ${isOwner ? 'you' : 'its author'} can find it.`
              : 'Public. Anyone can find and read it.'}
          </Text>
        </Group>
        <Button
          size="xs"
          variant="outline"
          color="gray.3"
          loading={saving}
          onClick={() => void toggle()}
        >
          {isPrivate ? 'Make public' : 'Make private'}
        </Button>
      </Group>
      {error && (
        <Text c="red.3" role="alert">
          {error}
        </Text>
      )}
    </div>
  )
}
