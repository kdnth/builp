import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Container,
  Group,
  Loader,
  Paper,
  Progress,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core'
import { SignpostIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError, getGenerationJob, type GenerationJob } from '../../lib/api'
import { unwatchJobId } from './generationJobsStore'
import {
  lessonProgressText,
  progressLabel,
  progressPercent,
  refusalCategoryLabel,
} from './generationProgress'

const POLL_INTERVAL_MS = 2000

export default function GenerationJobPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const [job, setJob] = useState<GenerationJob | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!jobId) return

    let cancelled = false
    let timeoutId: ReturnType<typeof setTimeout>

    async function poll() {
      try {
        const latest = await getGenerationJob(jobId as string)
        if (cancelled) return
        setJob(latest)

        if (latest.status === 'pending' || latest.status === 'running') {
          timeoutId = setTimeout(poll, POLL_INTERVAL_MS)
          return
        }

        unwatchJobId(latest.id)

        if (latest.status === 'succeeded') {
          if (!latest.course_id) {
            setError(
              "We couldn't open your course. Look for it in My Courses, or try again.",
            )
            return
          }
          // The course already exists in the shared catalog as soon as the
          // job succeeds, so there's nothing left to do here but go look
          // at it. CourseTreePage fetches it itself.
          navigate(`/courses/${latest.course_id}`)
        }
      } catch (err) {
        if (cancelled) return
        setError(
          err instanceof ApiError
            ? err.message
            : 'We lost track of your course. Reload the page to check on it.',
        )
      }
    }

    poll()

    return () => {
      cancelled = true
      clearTimeout(timeoutId)
    }
  }, [jobId, navigate])

  if (error) {
    return (
      <Container size="xs" py="xl">
        <Alert
          color="red"
          icon={<WarningCircleIcon weight="fill" />}
          radius="md"
          title="Well, that didn't work"
        >
          {error}
        </Alert>
      </Container>
    )
  }

  if (job?.status === 'refused') {
    return (
      <Container size="xs" py="xl">
        <Paper withBorder radius="md" p="xl">
          <Stack gap="md" align="center" ta="center">
            <ThemeIcon size={56} radius="xl" variant="light" color="yellow">
              <SignpostIcon size={30} weight="fill" />
            </ThemeIcon>
            <Stack gap={6} align="center">
              <Title order={2}>We can't make this one</Title>
              <Badge color="yellow" variant="light">
                {refusalCategoryLabel(job.refusal_category)}
              </Badge>
            </Stack>
            <Text size="sm">{job.refusal_reason}</Text>
            <Text c="dimmed" size="sm">
              Learning about tough subjects is fine. We just can't give advice
              about your own situation or explain how to hurt someone.
            </Text>
            <Group justify="center" gap="sm">
              <Button
                onClick={() =>
                  navigate('/courses/generate', { state: { job } })
                }
              >
                Change my topic
              </Button>
              <Button component={Link} to="/" variant="default">
                Back to courses
              </Button>
            </Group>
          </Stack>
        </Paper>
      </Container>
    )
  }

  if (job?.status === 'failed') {
    return (
      <Container size="xs" py="xl">
        <Paper withBorder radius="md" p="lg">
          <Stack gap="md">
            <Title order={2}>That one didn't work</Title>
            <Alert
              color="red"
              icon={<WarningCircleIcon weight="fill" />}
              radius="md"
            >
              <Stack gap="xs">
                <Text size="sm">
                  {job.error ?? 'Something went wrong. Try again.'}
                </Text>
                {job.uses_free_credit && (
                  <Text size="sm">
                    You still have your free course for today.
                  </Text>
                )}
              </Stack>
            </Alert>
            <Text size="xs" c="dimmed">
              Still stuck?{' '}
              <Anchor
                component={Link}
                to="/help"
                state={{ from: `/courses/generate/${job.id}`, jobId: job.id }}
                size="xs"
              >
                Tell us about it
              </Anchor>
            </Text>
            <Button component={Link} to="/courses/generate">
              Try again
            </Button>
          </Stack>
        </Paper>
      </Container>
    )
  }

  const lessonText = job ? lessonProgressText(job) : null

  return (
    <Container size="xs" py="xl">
      <Paper withBorder radius="md" p="lg">
        <Stack gap="md" align="center" ta="center">
          <Loader />
          <Title order={2}>
            {job ? `${progressLabel(job)}...` : 'Starting...'}
          </Title>
          <Text c="dimmed" size="sm">
            {job?.topic ?? 'Getting ready...'}
          </Text>
          <Stack gap={6} w="100%">
            <Progress
              value={job ? progressPercent(job) : 0}
              animated
              aria-label="Course progress"
            />
            {lessonText && (
              <Text size="sm" c="dimmed">
                {lessonText}
              </Text>
            )}
          </Stack>
          <Text c="dimmed" size="xs">
            This takes a minute or two. Feel free to look around. We'll tell you
            when it's ready.
          </Text>
        </Stack>
      </Paper>
    </Container>
  )
}
