import { useEffect, useState } from 'react'
import { SegmentedControl, TextInput } from '@mantine/core'
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import type { CourseType } from '../../types/course'
import classes from './CourseFilters.module.css'

export interface CourseFilter {
  q: string
  tag: string | null
  courseType: CourseType | 'all'
}

const NO_FILTER: CourseFilter = { q: '', tag: null, courseType: 'all' }

export function isFiltering(filter: CourseFilter): boolean {
  return (
    filter.q.trim() !== '' || filter.tag !== null || filter.courseType !== 'all'
  )
}

/** `search` is `filter.q` once they pause typing. */
export function useCourseFilters() {
  const [filter, setFilter] = useState(NO_FILTER)
  const [search, setSearch] = useState('')

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(filter.q), 300)
    return () => clearTimeout(timeout)
  }, [filter.q])

  return { filter, setFilter, search }
}

export default function CourseFilters({
  filter,
  setFilter,
}: {
  filter: CourseFilter
  setFilter: (filter: CourseFilter) => void
}) {
  return (
    <div className={classes.filters}>
      <TextInput
        data-tour="search-course-list"
        type="search"
        aria-label="Search courses"
        placeholder="Search courses"
        value={filter.q}
        onChange={(e) => setFilter({ ...filter, q: e.currentTarget.value })}
        leftSection={<MagnifyingGlassIcon size={18} />}
        className={classes.search}
      />
      <SegmentedControl
        value={filter.courseType}
        onChange={(value) =>
          setFilter({
            ...filter,
            courseType: value as CourseFilter['courseType'],
          })
        }
        aria-label="Filter by course type"
        data={[
          { label: 'All', value: 'all' },
          { label: 'Programming', value: 'programming' },
          { label: 'Other', value: 'general' },
        ]}
      />
      {filter.tag && (
        <button
          type="button"
          className={classes.tag}
          onClick={() => setFilter({ ...filter, tag: null })}
          aria-label={`Stop showing only ${filter.tag}`}
        >
          {filter.tag}
          <XIcon size={14} weight="bold" />
        </button>
      )}
    </div>
  )
}
