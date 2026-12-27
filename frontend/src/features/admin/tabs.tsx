import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  Alert,
  Button,
  Center,
  Code,
  Group,
  Loader,
  Pagination,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import {
  getAdminActivity,
  listAllCourses,
  listReports,
  type CourseVisibility,
  type FailedJob,
} from '../../lib/api'
import CourseRow from './CourseRow'
import { groupByDay } from './days'
import ReportCard from './ReportCard'
import { useLive } from './useLive'

const REFRESH_MS = 10_000

function Live({
  loaded,
  error,
  children,
}: {
  loaded: boolean
  error: string | null
  children: ReactNode
}) {
  return (
    <>
      {error && <Alert color="red">{error} We'll keep trying.</Alert>}
      {!loaded && !error && (
        <Center py="xl">
          <Loader />
        </Center>
      )}
      {children}
    </>
  )
}

interface TabProps {
  /** Something here changed the numbers at the top. */
  onChanged: () => Promise<void>
}

const ACTIVITY_STEP = 50
const ACTIVITY_MOST = 500

export function ActivityTab({ onChanged }: TabProps) {
  const [limit, setLimit] = useState(ACTIVITY_STEP)
  const load = useCallback(() => getAdminActivity(limit), [limit])
  const { data, error, refresh } = useLive(load, REFRESH_MS)
  const changed = async () => {
    await Promise.all([refresh(), onChanged()])
  }
  const days = data ? groupByDay(data.reports, data.courses) : []

  return (
    <Live loaded={data !== null} error={error}>
      {data && days.length === 0 && <Text c="dimmed">Nothing here yet.</Text>}
      {days.map((day) => (
        <Stack component="section" key={day.key} gap="sm">
          <Title order={2} size="h3">
            {day.label}
          </Title>
          {day.reports.length > 0 && (
            <>
              <Title order={3} size="h5">
                Reports ({day.reports.length})
              </Title>
              {day.reports.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  onChanged={changed}
                />
              ))}
            </>
          )}
          {day.courses.length > 0 && (
            <>
              <Title order={3} size="h5">
                New courses ({day.courses.length})
              </Title>
              {day.courses.map((course) => (
                <CourseRow
                  key={course.id}
                  course={course}
                  onChanged={changed}
                />
              ))}
            </>
          )}
        </Stack>
      ))}
      {data?.has_more && limit < ACTIVITY_MOST && (
        <Button
          variant="default"
          loading={data.reports.length + data.courses.length < limit}
          onClick={() => setLimit(limit + ACTIVITY_STEP)}
        >
          Show older
        </Button>
      )}
    </Live>
  )
}

function ReportList({ show, onChanged }: TabProps & { show: 'open' | 'done' }) {
  const load = useCallback(() => listReports(show), [show])
  const { data, error, refresh } = useLive(load, REFRESH_MS)

  return (
    <Live loaded={data !== null} error={error}>
      {data?.items.length === 0 && (
        <Text c="dimmed">
          {show === 'open' ? "You're all caught up." : 'Nothing here yet.'}
        </Text>
      )}
      {data?.items.map((report) => (
        <ReportCard
          key={report.id}
          report={report}
          onChanged={async () => {
            await Promise.all([refresh(), onChanged()])
          }}
        />
      ))}
    </Live>
  )
}

export function ReportsTab({ onChanged }: TabProps) {
  const [show, setShow] = useState<'open' | 'done'>('open')
  return (
    <>
      <SegmentedControl
        aria-label="Which reports to show"
        value={show}
        onChange={(value) => setShow(value as 'open' | 'done')}
        data={[
          { label: 'Open', value: 'open' },
          { label: 'Done', value: 'done' },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />
      <ReportList key={show} show={show} onChanged={onChanged} />
    </>
  )
}

const PAGE_SIZE = 50

export function CoursesTab({ onChanged }: TabProps) {
  const [q, setQ] = useState('')
  const [search] = useDebouncedValue(q, 300)
  const [show, setShow] = useState<'all' | CourseVisibility>('all')
  const [page, setPage] = useState(1)
  const load = useCallback(
    () =>
      listAllCourses({
        q: search,
        visibility: show === 'all' ? null : show,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    [search, show, page],
  )
  const { data, error, refresh } = useLive(load, 60_000)
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))

  // The last page can empty out while it's open.
  useEffect(() => {
    if (data && page > pageCount) setPage(pageCount)
  }, [data, page, pageCount])

  return (
    <>
      <Group gap="sm">
        <TextInput
          aria-label="Search every course"
          placeholder="Search by title or author"
          value={q}
          onChange={(event) => {
            setQ(event.currentTarget.value)
            setPage(1)
          }}
          style={{ flex: '1 1 220px' }}
        />
        <SegmentedControl
          aria-label="Which courses to show"
          value={show}
          onChange={(value) => {
            setShow(value as 'all' | CourseVisibility)
            setPage(1)
          }}
          data={[
            { label: 'All', value: 'all' },
            { label: 'Public', value: 'public' },
            { label: 'Link', value: 'link' },
            { label: 'Private', value: 'private' },
          ]}
        />
      </Group>
      <Live loaded={data !== null} error={error}>
        {data?.items.length === 0 && (
          <Text c="dimmed">No courses match that.</Text>
        )}
        {data?.items.map((course) => (
          <CourseRow
            key={course.id}
            course={course}
            onChanged={async () => {
              await Promise.all([refresh(), onChanged()])
            }}
          />
        ))}
        {pageCount > 1 && (
          <Pagination
            styles={{ control: { '--pagination-active-color': 'var(--ink)' } }}
            getControlProps={(control) => ({
              'aria-label': `Go to the ${control} page`,
            })}
            value={page}
            onChange={setPage}
            total={pageCount}
            mx="auto"
          />
        )}
      </Live>
    </>
  )
}

export function FailuresTab({ failures }: { failures: FailedJob[] }) {
  return (
    <>
      <Text c="dimmed">The last 10 courses that didn't get made, and why.</Text>
      {failures.length === 0 && <Text>None so far.</Text>}
      {failures.map((job) => (
        <Paper key={job.id} withBorder p={{ base: 'sm', sm: 'md' }}>
          <Stack gap="xs">
            <Text fw={700} style={{ overflowWrap: 'anywhere' }}>
              {job.topic}
            </Text>
            <Text size="xs" c="dimmed">
              {[
                new Date(job.created_at).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
                job.stage && `stopped at: ${job.stage}`,
                job.own_key ? 'their own key' : 'our key',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Code
              block
              style={{
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                maxHeight: 200,
                overflow: 'auto',
              }}
            >
              {[job.error_type, job.error_message].filter(Boolean).join(': ') ||
                'No error was saved.'}
            </Code>
          </Stack>
        </Paper>
      ))}
    </>
  )
}
