import {
  Center,
  Container,
  Loader,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useSearchParams } from 'react-router-dom'
import {
  getAdminOverview,
  type AdminOverview,
  type WeekCount,
} from '../../lib/api'
import LoadError from '../layout/LoadError'
import { ActivityTab, CoursesTab, FailuresTab, ReportsTab } from './tabs'
import { useLive } from './useLive'

const TABS = [
  { value: 'days', label: 'By day' },
  { value: 'reports', label: 'Reports' },
  { value: 'courses', label: 'All courses' },
  { value: 'failures', label: 'Failed' },
]

const short = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1,
})

function Stat({
  label,
  value,
  note,
}: {
  label: string
  value: number
  note: string
}) {
  return (
    <Paper withBorder p="sm">
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text fz={28} fw={700} lh={1.2}>
        {short.format(value)}
      </Text>
      <Text size="xs" c="dimmed">
        {note}
      </Text>
    </Paper>
  )
}

function Numbers({ overview }: { overview: AdminOverview }) {
  const week = (label: string, { this_week, last_week }: WeekCount) => (
    <Stat
      label={label}
      value={this_week}
      note={`${short.format(last_week)} the week before`}
    />
  )
  return (
    <Stack component="section" gap="sm" aria-label="Numbers">
      <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
        <Stat
          label="Open reports"
          value={overview.open_reports}
          note={overview.open_reports ? 'waiting on us' : 'all caught up'}
        />
        <Stat label="People" value={overview.people} note="all time" />
        <Stat
          label="Courses"
          value={
            overview.public_courses +
            overview.link_courses +
            overview.private_courses
          }
          note={`${overview.public_courses} public, ${overview.link_courses} by link, ${overview.private_courses} private (${overview.locked_courses} locked)`}
        />
      </SimpleGrid>
      <Title order={2} size="h5" mt="xs">
        Last 7 days
      </Title>
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
        {week('New people', overview.new_people)}
        {week('People reading', overview.readers)}
        {week('Lessons finished', overview.lessons_finished)}
        {week('New courses', overview.new_courses)}
        {week('Written by AI', overview.courses_written)}
        {week('Courses that failed', overview.courses_failed)}
        {week('Topics refused', overview.topics_refused)}
        {week('Tokens on our key', overview.tokens_on_our_key)}
      </SimpleGrid>
    </Stack>
  )
}

export default function AdminPage() {
  const [params, setParams] = useSearchParams()
  const { data, error, refresh } = useLive(getAdminOverview, 60_000)
  const asked = params.get('tab')
  const tab = TABS.some(({ value }) => value === asked) ? asked : 'days'

  // Someone who isn't an admin gets the API's explanation here.
  if (error && !data) {
    return <LoadError message={error} onRetry={() => void refresh()} />
  }
  if (!data) {
    return (
      <Center py={80}>
        <Loader />
      </Center>
    )
  }

  return (
    <Container size="md" pt="sm" pb={80} px={{ base: 16, sm: 24 }}>
      <Stack gap="lg">
        <Title order={1}>Admin</Title>
        <Numbers overview={data} />
        <SegmentedControl
          aria-label="What to look at"
          value={tab ?? 'days'}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
          data={TABS}
          mt="md"
        />
        {tab === 'days' && <ActivityTab onChanged={refresh} />}
        {tab === 'reports' && <ReportsTab onChanged={refresh} />}
        {tab === 'courses' && <CoursesTab onChanged={refresh} />}
        {tab === 'failures' && <FailuresTab failures={data.recent_failures} />}
      </Stack>
    </Container>
  )
}
