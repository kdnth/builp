import {
  Anchor,
  Badge,
  Button,
  Code,
  Group,
  Paper,
  Stack,
  Text,
  Textarea,
} from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  addReportNote,
  deleteReport,
  setReportStatus,
  type Report,
  type ReportStatus,
} from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import VisibilityMenu from '../course-catalog/VisibilityMenu'
import { errorText } from './useLive'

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

export default function ReportCard({
  report,
  onChanged,
}: {
  report: Report
  onChanged: () => Promise<void>
}) {
  const userId = useAuthSession().data?.user.id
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
    <Paper withBorder p={{ base: 'sm', sm: 'md' }}>
      <Stack gap="sm">
        <Group justify="space-between" gap="xs">
          <Group gap="xs">
            <Badge color={color} variant="light">
              {label}
            </Badge>
            <Badge color="gray" variant="light">
              {report.kind === 'appeal' ? 'locked course' : report.kind}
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

        {report.course && (
          <Stack gap={6}>
            <Text size="xs" c="dimmed" style={wrap}>
              Course:{' '}
              <Anchor
                component={Link}
                to={`/courses/${encodeURIComponent(report.course.id)}`}
                size="xs"
              >
                {report.course.title}
              </Anchor>
              {report.course.sent_by_author
                ? ', sent by its author'
                : ', not sent by its author'}
            </Text>
            <VisibilityMenu
              course={report.course}
              someoneElses={report.course.owner_user_id !== userId}
              onChanged={onChanged}
            />
          </Stack>
        )}
        {report.kind === 'appeal' && !report.course && (
          <Text size="xs" c="dimmed">
            {report.course_id
              ? 'The course they mean is gone.'
              : "They didn't send this from a course's page."}
          </Text>
        )}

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
