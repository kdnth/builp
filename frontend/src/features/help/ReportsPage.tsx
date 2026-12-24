import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Code,
  Container,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  addReportNote,
  ApiError,
  deleteReport,
  listReports,
  setReportStatus,
  type Report,
  type ReportStatus,
} from '../../lib/api'
import LoadError from '../layout/LoadError'

const REFRESH_MS = 10_000

const STATUS: Record<ReportStatus, { label: string; color: string }> = {
  new: { label: 'New', color: 'red' },
  working: { label: 'Working on it', color: 'yellow' },
  done: { label: 'Done', color: 'green' },
}

const wrap = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

const errorText = (err: unknown) =>
  err instanceof ApiError
    ? err.message
    : "We couldn't reach the server. Check your connection."

function ReportCard({
  report,
  onChanged,
}: {
  report: Report
  onChanged: () => Promise<void>
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await onChanged()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const { label, color } = STATUS[report.status]

  return (
    <Paper withBorder radius="md" p={{ base: 'sm', sm: 'md' }}>
      <Stack gap="sm">
        <Group justify="space-between" gap="xs">
          <Group gap="xs">
            <Badge color={color} variant="light">
              {label}
            </Badge>
            <Badge color="gray" variant="light">
              {report.kind}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed">
            {when(report.created_at)}
          </Text>
        </Group>

        <Text style={wrap}>{report.message}</Text>

        <Stack gap={2}>
          <Text size="xs" c="dimmed" style={wrap}>
            From:{' '}
            {report.contact_email ? (
              <Anchor
                size="xs"
                href={`mailto:${encodeURIComponent(report.contact_email)}?subject=Your%20builp%20message`}
              >
                {report.contact_email}
              </Anchor>
            ) : (
              'no email left'
            )}
            {report.user_id ? '' : ' (signed out)'}
          </Text>
          {report.page && (
            <Text size="xs" c="dimmed" style={wrap}>
              Page: {/* Sent by the browser, so only link to our own pages. */}
              {/^\/(?!\/)/.test(report.page) ? (
                <Anchor component={Link} to={report.page} size="xs">
                  {report.page}
                </Anchor>
              ) : (
                report.page
              )}
            </Text>
          )}
          {report.page_detail && (
            <Text size="xs" c="dimmed" style={wrap}>
              {report.page_detail}
            </Text>
          )}
          {report.user_agent && (
            <Text size="xs" c="dimmed" lineClamp={2}>
              Device: {report.user_agent}
            </Text>
          )}
        </Stack>

        {report.job && (
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              Course request: {report.job.topic} ({report.job.status})
            </Text>
            {report.job.error && (
              <Code block style={wrap}>
                {JSON.stringify(report.job.error, null, 2)}
              </Code>
            )}
          </Stack>
        )}

        {report.error_detail && (
          <Code block style={{ ...wrap, maxHeight: 240, overflow: 'auto' }}>
            {report.error_detail}
          </Code>
        )}

        {report.notes.map((entry, index) => (
          <Paper
            key={index}
            radius="sm"
            p="xs"
            bg="var(--mantine-color-default-hover)"
          >
            <Text size="xs" c="dimmed">
              {entry.author}, {when(entry.created_at)}
            </Text>
            <Text size="sm" style={wrap}>
              {entry.body}
            </Text>
          </Paper>
        ))}

        <Textarea
          aria-label="Add a note"
          placeholder="Add a note. Only we can see these."
          autosize
          minRows={1}
          maxLength={4000}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        {error && (
          <Text size="sm" c="red">
            {error}
          </Text>
        )}
        <Group gap="xs">
          {note.trim() && (
            <Button
              size="xs"
              loading={busy}
              onClick={() =>
                void run(async () => {
                  await addReportNote(report.id, note.trim())
                  setNote('')
                })
              }
            >
              Save note
            </Button>
          )}
          {report.status === 'new' && (
            <Button
              size="xs"
              variant="default"
              disabled={busy}
              onClick={() =>
                void run(() => setReportStatus(report.id, 'working'))
              }
            >
              Start on it
            </Button>
          )}
          <Button
            size="xs"
            variant="default"
            disabled={busy}
            onClick={() =>
              void run(() =>
                setReportStatus(
                  report.id,
                  report.status === 'done' ? 'new' : 'done',
                ),
              )
            }
          >
            {report.status === 'done' ? 'Reopen' : 'Mark done'}
          </Button>
          <Button
            size="xs"
            variant="subtle"
            color="red"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Delete this report for good?')) {
                void run(() => deleteReport(report.id))
              }
            }}
          >
            Delete
          </Button>
        </Group>
      </Stack>
    </Paper>
  )
}

export default function ReportsPage() {
  const [show, setShow] = useState<'open' | 'done'>('open')
  const [reports, setReports] = useState<Report[] | null>(null)
  const [openCount, setOpenCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  // Only the newest request may change the page, or a slow refresh could
  // bring back a report that was just closed.
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++latest.current
    try {
      const result = await listReports(show)
      if (request !== latest.current) return
      setReports(result.items)
      setOpenCount(result.open_count)
      setError(null)
    } catch (err) {
      if (request === latest.current) setError(errorText(err))
    }
  }, [show])

  useEffect(() => {
    void refresh()
    // A hidden tab does not ask. It catches up when it is opened again.
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const timer = setInterval(refreshIfVisible, REFRESH_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      latest.current += 1
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [refresh])

  if (error && !reports) {
    return <LoadError message={error} onRetry={() => void refresh()} />
  }

  return (
    <Container size="sm" py="xl">
      <Stack gap="lg">
        <Stack gap={4}>
          <Title order={1}>Reports</Title>
          <Text size="sm" c="dimmed">
            {openCount === 0 ? 'Nothing open.' : `${openCount} open.`} New ones
            show up here on their own.
          </Text>
        </Stack>
        <SegmentedControl
          aria-label="Which reports to show"
          value={show}
          onChange={(value) => {
            setReports(null)
            setShow(value as 'open' | 'done')
          }}
          data={[
            { label: 'Open', value: 'open' },
            { label: 'Done', value: 'done' },
          ]}
          style={{ alignSelf: 'flex-start' }}
        />
        {error && (
          <Alert color="red" radius="md">
            {error} We'll keep trying.
          </Alert>
        )}
        {!reports && (
          <Center py="xl">
            <Loader />
          </Center>
        )}
        {reports?.length === 0 && (
          <Text c="dimmed">
            {show === 'open' ? "You're all caught up." : 'Nothing here yet.'}
          </Text>
        )}
        {reports?.map((report) => (
          <ReportCard key={report.id} report={report} onChanged={refresh} />
        ))}
      </Stack>
    </Container>
  )
}
