import { useState } from 'react'
import { Anchor, Badge, Button, Group, Paper, Text } from '@mantine/core'
import { Link } from 'react-router-dom'
import { setCourseVisibility, type AdminCourse } from '../../lib/api'
import { errorText } from './useLive'

const people = (count: number) =>
  `${count} ${count === 1 ? 'person' : 'people'}`

export default function CourseRow({
  course,
  onChanged,
}: {
  course: AdminCourse
  onChanged: () => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isPrivate = course.visibility === 'private'

  async function toggle() {
    setSaving(true)
    setError(null)
    try {
      await setCourseVisibility(course.id, isPrivate ? 'public' : 'private')
      await onChanged()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const facts = [
    course.author?.name ? `by ${course.author.name}` : 'no author name',
    new Date(course.created_at).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    course.written_by_ai && 'made on builp',
    `saved by ${people(course.saved_count)}`,
    `read by ${people(course.reader_count)}`,
  ].filter(Boolean)

  return (
    <Paper withBorder p={{ base: 'sm', sm: 'md' }}>
      <Group justify="space-between" gap="sm">
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <Group gap="xs">
            <Anchor
              component={Link}
              to={`/courses/${encodeURIComponent(course.id)}`}
              c="inherit"
              fw={700}
              style={{ overflowWrap: 'anywhere' }}
            >
              {course.title}
            </Anchor>
            <Badge color={isPrivate ? 'gray' : 'green'} variant="light">
              {isPrivate ? 'Private' : 'Public'}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
            {facts.join(' · ')}
          </Text>
        </div>
        <Button
          size="xs"
          variant="default"
          loading={saving}
          aria-label={`Make ${course.title} ${isPrivate ? 'public' : 'private'}`}
          onClick={() => void toggle()}
        >
          {isPrivate ? 'Make public' : 'Make private'}
        </Button>
      </Group>
      {error && (
        <Text size="sm" c="red.3" role="alert">
          {error}
        </Text>
      )}
    </Paper>
  )
}
