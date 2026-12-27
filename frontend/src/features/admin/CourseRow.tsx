import { Anchor, Group, Paper, Text } from '@mantine/core'
import { Link } from 'react-router-dom'
import type { AdminCourse } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import VisibilityMenu from '../course-catalog/VisibilityMenu'

const people = (count: number) =>
  `${count} ${count === 1 ? 'person' : 'people'}`

export default function CourseRow({
  course,
  onChanged,
}: {
  course: AdminCourse
  onChanged: () => Promise<void>
}) {
  const userId = useAuthSession().data?.user.id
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
          </Group>
          <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
            {facts.join(' · ')}
          </Text>
        </div>
        <VisibilityMenu
          course={course}
          someoneElses={course.owner_user_id !== userId}
          onChanged={onChanged}
        />
      </Group>
    </Paper>
  )
}
