import {
  Alert,
  Anchor,
  Button,
  Container,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ApiError, sendReport, type ReportKind } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import { CONTACT_EMAIL, type HelpLinkState } from '../../lib/contact'

const PROMPTS: Record<ReportKind, string> = {
  problem: 'What were you doing, and what happened?',
  question: 'What do you want to know?',
  idea: 'What would make builp better?',
}

export default function HelpPage() {
  const session = useAuthSession()
  const linkState = useLocation().state as HelpLinkState | null
  // Tapping Help while on this page is not where the trouble was.
  const state = linkState?.from === '/help' ? null : linkState
  const [kind, setKind] = useState<ReportKind>('problem')
  const [message, setMessage] = useState('')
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
        message,
        contact_email: email.trim() || null,
        page: state?.from ?? null,
        job_id: state?.jobId ?? null,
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
      <Container size="xs" py="xl">
        <Paper withBorder radius="md" p="lg">
          <Stack gap="md">
            <Title order={2}>Got it, thank you</Title>
            <Text size="sm">
              {email.trim()
                ? "We'll read it and write back if we need to know more."
                : "We'll read it. You didn't leave an email, so we can't write back."}
            </Text>
            <Button component={Link} to={state?.from ?? '/'}>
              Back to builp
            </Button>
          </Stack>
        </Paper>
      </Container>
    )
  }

  return (
    <Container size="xs" py="xl">
      <Paper withBorder radius="md" p="lg">
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <Stack gap={4}>
              <Title order={2}>How can we help?</Title>
              {CONTACT_EMAIL && (
                <Text size="sm" c="dimmed">
                  Tell us here, or email{' '}
                  <Anchor href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </Anchor>
                  .
                </Text>
              )}
            </Stack>
            <SegmentedControl
              aria-label="What is this about?"
              value={kind}
              onChange={(value) => setKind(value as ReportKind)}
              data={[
                { label: 'Problem', value: 'problem' },
                { label: 'Question', value: 'question' },
                { label: 'Idea', value: 'idea' },
              ]}
            />
            <Textarea
              label={PROMPTS[kind]}
              autosize
              minRows={4}
              maxRows={14}
              maxLength={4000}
              value={message}
              onChange={(e) => setMessage(e.currentTarget.value)}
              required
            />
            <TextInput
              label="Your email"
              description="Only if you'd like a reply."
              type="email"
              maxLength={254}
              value={email}
              onChange={(e) => setTypedEmail(e.currentTarget.value)}
            />
            <Text size="xs" c="dimmed">
              We'll include{' '}
              {state?.jobId
                ? 'which course this was '
                : state?.from
                  ? 'the page you were on '
                  : ''}
              {state?.jobId || state?.from ? 'and ' : ''}
              your browser type, so we can look into it.
            </Text>
            {error && (
              <Alert
                color="red"
                radius="md"
                icon={<WarningCircleIcon weight="fill" />}
              >
                {error}
              </Alert>
            )}
            <Button type="submit" loading={sending} disabled={!message.trim()}>
              Send
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  )
}
