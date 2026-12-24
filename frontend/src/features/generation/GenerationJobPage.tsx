import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Container,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { ApiError, getGenerationJob, type GenerationJob } from '../../lib/api'
import { Logo } from '../books/Logo'
import classes from './GenerationJobPage.module.css'
import { unwatchJobId, useGenerationJobs } from './generationJobsStore'
import {
  progressLabel,
  progressPercent,
  refusalCategoryLabel,
} from './generationProgress'

const POLL_INTERVAL_MS = 2000

// One block per lesson, until there are too many to tell apart.
const MOST_BLOCKS = 24

function WritingScreen({ job }: { job: GenerationJob | null }) {
  const topic = job?.topic ?? 'Your course'
  const total = job?.lessons_total ?? 0
  const written = Math.min(job?.lessons_completed ?? 0, total)
  const inLessons = job?.stage === 'lessons' && total > 0
  const label = inLessons
    ? `We're writing lesson ${Math.min(written + 1, total)} of ${total}`
    : job
      ? progressLabel(job)
      : 'Getting started'

  return (
    <div className={classes.writing}>
      <Logo className={classes.eyes} />
      <div className={classes.book}>
        <h1 style={{ fontSize: `${bookTitleSize(topic)}px` }}>{topic}</h1>
      </div>
      <div className={classes.below}>
        <div className={classes.inner}>
          <p className={classes.label} role="status">
            {label}
          </p>
          {inLessons && total <= MOST_BLOCKS ? (
            <div
              role="progressbar"
              aria-label="Lessons written"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={written}
              className={classes.blocks}
            >
              {Array.from({ length: total }, (_, index) => (
                <span key={index} data-done={index < written || undefined} />
              ))}
            </div>
          ) : (
            <div
              role="progressbar"
              aria-label="Course progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={job ? Math.round(progressPercent(job)) : 0}
              className={classes.blocks}
            >
              <span
                className={classes.bar}
                style={
                  {
                    '--done': `${job ? progressPercent(job) : 0}%`,
                  } as CSSProperties
                }
              />
            </div>
          )}
          <p className={classes.wait}>
            You don't have to wait here. Go read something and we'll tell you
            when it's done.
          </p>
          <Button
            component={Link}
            to="/explore"
            size="lg"
            className={classes.explore}
          >
            Find something to read
          </Button>
        </div>
      </div>
    </div>
  )
}

function bookTitleSize(topic: string): number {
  return topic.length <= 24 ? 57 : topic.length <= 60 ? 40 : 28
}

export default function GenerationJobPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const [job, setJob] = useState<GenerationJob | null>(null)
  // The header usually knows this one already.
  const listed = useGenerationJobs().jobs.find(({ id }) => id === jobId)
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
        <Paper p="xl">
          <Stack gap="md">
            <Stack gap={6} align="flex-start">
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
            <Group gap="sm">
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
        <Paper p="xl">
          <Stack gap="md">
            <Title order={2}>That one didn't work</Title>
            <Alert color="red" icon={<WarningCircleIcon weight="fill" />}>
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

  return <WritingScreen job={job ?? listed ?? null} />
}
