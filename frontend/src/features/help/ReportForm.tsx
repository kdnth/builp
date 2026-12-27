import {
  Alert,
  Button,
  NativeSelect,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { ApiError, sendReport, type ReportKind } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import { courseOnPage } from './reportPlace'

const PROMPTS: Record<ReportKind, string> = {
  problem: 'What were you doing, and what happened?',
  question: 'What do you want to know?',
  idea: 'What would make builp better?',
  appeal: 'Which course is it, and what would you like to say about it?',
}

interface ReportFormProps {
  /** Path of the page the report is about. */
  page?: string
  pageDetail?: string
  /** Set when the page crashed. The person need not write anything then. */
  errorDetail?: string
  jobId?: string
  /** A course of theirs that is locked, to ask about. */
  appealCourseId?: string
  /** A question from the help chat, to send to a person instead. */
  initialQuestion?: string
  doneLabel: string
  onDone: () => void
}

export default function ReportForm({
  page,
  pageDetail,
  errorDetail,
  jobId,
  appealCourseId,
  initialQuestion,
  doneLabel,
  onDone,
}: ReportFormProps) {
  const session = useAuthSession()
  const [kind, setKind] = useState<ReportKind>(
    appealCourseId ? 'appeal' : initialQuestion ? 'question' : 'problem',
  )
  const [message, setMessage] = useState(initialQuestion ?? '')
  // null until edited, so the account's email can fill in once it loads.
  const [typedEmail, setTypedEmail] = useState<string | null>(null)
  const email = typedEmail ?? session.data?.user.email ?? ''
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setSending(true)
    try {
      await sendReport({
        kind,
        message: message.trim() || 'The page crashed.',
        contact_email: email.trim() || null,
        page: page ?? null,
        page_detail: pageDetail ?? null,
        error_detail: errorDetail ?? null,
        job_id: jobId ?? null,
        course_id:
          kind === 'appeal' ? (appealCourseId ?? courseOnPage(page)) : null,
      })
      setSent(true)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "That didn't send. Check your connection and try again.",
      )
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <Stack gap="md">
        <Text fw={600}>Got it, thank you!</Text>
        <Text size="sm">
          {email.trim()
            ? "We'll read it and write back if we need to know more."
            : "We'll read it. You didn't leave an email, so we can't write back."}
        </Text>
        <Button onClick={onDone}>{doneLabel}</Button>
      </Stack>
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        {!appealCourseId && (
          <NativeSelect
            label="What is this about?"
            value={kind}
            onChange={(e) => setKind(e.currentTarget.value as ReportKind)}
            data={[
              { label: 'Problem', value: 'problem' },
              { label: 'Question', value: 'question' },
              { label: 'Idea', value: 'idea' },
              { label: 'Locked course', value: 'appeal' },
            ]}
          />
        )}
        <Textarea
          label={
            appealCourseId
              ? 'What would you like to ask, or why should we unlock it?'
              : PROMPTS[kind]
          }
          autosize
          minRows={4}
          maxRows={14}
          maxLength={4000}
          value={message}
          onChange={(e) => setMessage(e.currentTarget.value)}
          required={!errorDetail}
        />
        <TextInput
          label="Your email"
          description="Only if you'd like a reply."
          type="email"
          maxLength={254}
          value={email}
          onChange={(e) => setTypedEmail(e.currentTarget.value)}
        />
        {error && (
          <Alert
            color="red"

            icon={<WarningCircleIcon weight="fill" />}
          >
            {error}
          </Alert>
        )}
        <Button
          type="submit"
          loading={sending}
          disabled={!message.trim() && !errorDetail}
        >
          Send
        </Button>
      </Stack>
    </form>
  )
}
