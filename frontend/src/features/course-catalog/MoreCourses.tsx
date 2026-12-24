import { useState, type ReactNode } from 'react'
import { Group, Text, Title } from '@mantine/core'
import { useCourses } from '../../hooks/useCourses'
import { CoverGrid } from '../books/CoverGrid'
import type { CourseFilter } from './CourseFilters'
import LibraryTile from './LibraryTile'

const SHOWN = 6

/** Everyone else's courses, on the home page. Without this, a new account
 * opens to an empty page and has to find Explore in the menu. */
export default function MoreCourses({
  filter,
  onTagClick,
  onSaved,
  seeAll,
}: {
  filter: CourseFilter
  onTagClick: (tag: string) => void
  onSaved: () => void
  seeAll: ReactNode
}) {
  const [error, setError] = useState<string | null>(null)
  const { courses, refetch } = useCourses({
    q: filter.q,
    tag: filter.tag ?? undefined,
    courseType: filter.courseType === 'all' ? undefined : filter.courseType,
    limit: 24,
  })
  // `saved` covers the ones they made as well.
  const others = courses.filter((course) => !course.saved).slice(0, SHOWN)

  if (others.length === 0) return null

  return (
    <section aria-labelledby="more-courses">
      <Group justify="space-between" align="baseline" mt={56} mb="lg">
        <Title order={2} id="more-courses">
          Borrow one from someone else
        </Title>
        {seeAll}
      </Group>
      {error && (
        <Text c="red.3" role="alert" mb="md">
          {error}
        </Text>
      )}
      <CoverGrid>
        {others.map((course) => (
          <LibraryTile
            key={course.id}
            course={course}
            onTagClick={onTagClick}
            onError={setError}
            onSavedChange={() => {
              void refetch()
              onSaved()
            }}
          />
        ))}
      </CoverGrid>
    </section>
  )
}
