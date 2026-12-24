import { useEffect, useState } from 'react'
import { Container, Pagination, Stack, Text, Title } from '@mantine/core'
import { useCourses } from '../../hooks/useCourses'
import { CoverGrid, CoverGridSkeleton } from '../books/CoverGrid'
import LoadError from '../layout/LoadError'
import CourseFilters, { isFiltering, useCourseFilters } from './CourseFilters'
import LibraryTile from './LibraryTile'

const PAGE_SIZE = 24

export default function ExplorePage() {
  const { filter, setFilter, search } = useCourseFilters()
  const [page, setPage] = useState(1)
  const [saveError, setSaveError] = useState<string | null>(null)
  const { courses, total, loading, error, refetch } = useCourses({
    q: search,
    tag: filter.tag ?? undefined,
    courseType: filter.courseType === 'all' ? undefined : filter.courseType,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  })
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    setPage(1)
  }, [search, filter.tag, filter.courseType])

  return (
    <Container size={1280} px={{ base: 24, md: 60 }} pt="sm" pb={80}>
      <Stack gap="xl">
        <Title order={1} maw={620}>
          Borrow one from someone else
        </Title>
        <CourseFilters filter={filter} setFilter={setFilter} />
        {saveError && (
          <Text c="red.3" role="alert">
            {saveError}
          </Text>
        )}
        {loading && courses.length === 0 && <CoverGridSkeleton />}
        {!loading && error && (
          <LoadError message={error} onRetry={() => void refetch()} />
        )}
        {!loading && !error && courses.length === 0 && (
          <Text className="soft">
            {isFiltering(filter)
              ? 'Nothing matches that. Try a different search.'
              : 'No courses here yet.'}
          </Text>
        )}
        {!error && courses.length > 0 && (
          <CoverGrid>
            {courses.map((course) => (
              <LibraryTile
                key={course.id}
                course={course}
                onTagClick={(tag) => setFilter({ ...filter, tag })}
                onError={setSaveError}
              />
            ))}
          </CoverGrid>
        )}
        {!loading && pageCount > 1 && (
          <Pagination
            styles={{ control: { '--pagination-active-color': 'var(--ink)' } }}
            getControlProps={(control) => ({
              'aria-label': `Go to the ${control} page`,
            })}
            value={page}
            onChange={(next) => {
              setPage(next)
              window.scrollTo({ top: 0 })
            }}
            total={pageCount}
            mx="auto"
          />
        )}
      </Stack>
    </Container>
  )
}
