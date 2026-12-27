import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Alert,
  Anchor,
  Button,
  Collapse,
  Container,
  PasswordInput,
  Radio,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'
import {
  ApiError,
  createGenerationJob,
  type CodePracticeChoice,
  type CreateGenerationJobInput,
  type GenerationJob,
  type GenerationMode,
  type LearnerLevel,
  type ReadingStyle,
} from '../../lib/api'
import type { CourseType } from '../../types/course'
import { useAuthSession } from '../../lib/auth'
import { clearPendingTopic, pendingTopic } from '../../lib/pendingTopic'
import { watchGenerationJob } from './generationJobsStore'

interface Placeholders {
  topic: string
  audience: string
}

const PLACEHOLDERS: Record<string, Placeholders> = {
  javascript: {
    topic: 'JavaScript array methods (map, filter, reduce)',
    audience: 'People who know basic JavaScript but not these yet',
  },
  python: {
    topic: 'Python dictionaries and list comprehensions',
    audience: 'Beginners who know variables, loops, and functions',
  },
  // A programming language we can't run.
  none: {
    topic: 'Goroutines and channels in Go',
    audience: 'People who know basic Go but not concurrency',
  },
  general: {
    topic: 'How supply and demand set prices',
    audience: "Someone who's never taken economics",
  },
}

interface SizeSelectProps {
  label: string
  max: number
  /** null leaves it to us. */
  value: number | null
  onChange: (value: number | null) => void
}

function SizeSelect({ label, max, value, onChange }: SizeSelectProps) {
  return (
    <Select
      label={label}
      value={value === null ? 'auto' : String(value)}
      onChange={(next) =>
        onChange(next === null || next === 'auto' ? null : Number(next))
      }
      allowDeselect={false}
      data={[
        { label: 'Decide for me', value: 'auto' },
        ...Array.from({ length: max }, (_, index) => String(index + 1)),
      ]}
    />
  )
}

export default function GenerateCoursePage() {
  const navigate = useNavigate()
  const session = useAuthSession()
  // A refused job sends the learner back here with their request filled in.
  const previous = (useLocation().state as { job?: GenerationJob } | null)?.job
  const [topic, setTopic] = useState(previous?.topic ?? pendingTopic())
  const [audience, setAudience] = useState(previous?.audience ?? '')
  const [numUnits, setNumUnits] = useState(previous?.num_units ?? null)
  const [lessonsPerUnit, setLessonsPerUnit] = useState(
    previous?.lessons_per_unit ?? null,
  )
  const [courseType, setCourseType] = useState<CourseType>(
    previous?.course_type ?? 'programming',
  )
  const [language, setLanguage] = useState<CodePracticeChoice>(
    previous?.language ?? 'javascript',
  )
  const [learningGoals, setLearningGoals] = useState(
    previous?.learning_goals ?? '',
  )
  const [level, setLevel] = useState<LearnerLevel>(
    previous?.level ?? 'beginner',
  )
  const [notes, setNotes] = useState(previous?.notes ?? '')
  const [readingStyle, setReadingStyle] = useState<ReadingStyle>(
    previous?.reading_style ?? 'single',
  )
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(
    Boolean(
      previous?.num_units ||
      previous?.lessons_per_unit ||
      (previous?.course_type === 'general' && previous.language !== 'auto'),
    ),
  )
  const [generationMode, setGenerationMode] =
    useState<GenerationMode>('free_credit')
  const [providerApiKey, setProviderApiKey] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const baseInput = {
        topic,
        audience,
        num_units: numUnits ?? undefined,
        lessons_per_unit: lessonsPerUnit ?? undefined,
        course_type: courseType,
        language,
        learning_goals: learningGoals.trim() || null,
        level,
        notes: notes.trim() || null,
        reading_style: readingStyle,
      }

      let input: CreateGenerationJobInput
      if (generationMode === 'provider_api_key') {
        const trimmedKey = providerApiKey.trim()
        if (!trimmedKey) {
          setError('Enter your Anthropic API key.')
          setSubmitting(false)
          return
        }
        input = {
          ...baseInput,
          generation_mode: 'provider_api_key',
          provider: 'anthropic',
          provider_api_key: trimmedKey,
        }
      } else {
        input = {
          ...baseInput,
          generation_mode: 'free_credit',
        }
      }

      const job = await createGenerationJob(input)
      clearPendingTopic()
      watchGenerationJob(job)
      navigate(`/courses/generate/${job.id}`)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We couldn't start your course. Try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (!session.isPending && !session.data) {
    return (
      <Container size="xs" pt="sm" pb={80} px={24}>
        <Stack gap="md">
          <Title order={1}>Make a course</Title>
          <Text className="soft">
            Sign in, tell us what you want to learn, and AI will write you a
            course.
          </Text>
          <Button component={Link} to="/sign-in">
            Sign in
          </Button>
        </Stack>
      </Container>
    )
  }

  const placeholders =
    courseType === 'general'
      ? PLACEHOLDERS.general
      : (PLACEHOLDERS[language] ?? PLACEHOLDERS.javascript)

  return (
    <Container size="xs" pt="sm" pb={80} px={24}>
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <Stack gap={4}>
            <Title order={1}>Make a course</Title>
            <Text className="soft">
              Tell us what you want to learn. AI writes the lessons and practice
              for you, and you can edit anything after. It takes a minute or
              two.
            </Text>
          </Stack>
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              What kind of course?
            </Text>
            <SegmentedControl
              value={courseType}
              onChange={(value) => {
                const nextType = value as CourseType
                setCourseType(nextType)
                setLanguage(nextType === 'programming' ? 'javascript' : 'auto')
                setReadingStyle(
                  nextType === 'programming' ? 'single' : 'interleaved',
                )
              }}
              data={[
                { label: 'Programming', value: 'programming' },
                { label: 'Other subject', value: 'general' },
              ]}
            />
          </Stack>
          {courseType === 'programming' && (
            <Stack gap={4}>
              <Text size="sm" fw={500}>
                Programming language
              </Text>
              <SegmentedControl
                value={language}
                onChange={(value) => setLanguage(value as CodePracticeChoice)}
                data={[
                  { label: 'JavaScript', value: 'javascript' },
                  { label: 'Python', value: 'python' },
                  { label: 'Other', value: 'none' },
                ]}
              />
              {language === 'none' && (
                <Text size="sm" className="soft">
                  You won't be able to run code in this course, but you'll still
                  get good lessons, with examples to read and games to practice
                  with. Say which language you want below.
                </Text>
              )}
            </Stack>
          )}
          <TextInput
            label="What should it teach?"
            placeholder={placeholders.topic}
            value={topic}
            onChange={(e) => setTopic(e.currentTarget.value)}
            required
          />
          <TextInput
            label="Who is it for?"
            placeholder={placeholders.audience}
            value={audience}
            onChange={(e) => setAudience(e.currentTarget.value)}
            required
          />
          <Radio.Group
            label="Free course or your own key?"
            description="You get one free course every 24 hours."
            value={generationMode}
            onChange={(value) => {
              const nextMode = value as GenerationMode
              setGenerationMode(nextMode)
              if (nextMode === 'free_credit') {
                setProviderApiKey('')
              }
            }}
          >
            <Stack gap={8} mt={6}>
              <Radio value="free_credit" label="Use my free course" />
              <Radio
                value="provider_api_key"
                label="Use my own Anthropic API key, with no daily limit"
              />
            </Stack>
          </Radio.Group>
          {generationMode === 'provider_api_key' && (
            <PasswordInput
              label="Anthropic API key"
              description="We use it to make this course, then forget it. We never save it. Anthropic will bill you for what it uses."
              placeholder="Paste your key"
              value={providerApiKey}
              onChange={(e) => setProviderApiKey(e.currentTarget.value)}
              required
            />
          )}

          <Anchor
            component="button"
            type="button"
            size="sm"
            onClick={() => setMoreOptionsOpen((open) => !open)}
          >
            {moreOptionsOpen ? 'Fewer options' : 'More options'}
          </Anchor>
          <Collapse expanded={moreOptionsOpen}>
            <Stack gap="md">
              {courseType === 'general' && (
                <Select
                  label="Code practice"
                  description="Handy for subjects like statistics."
                  value={language}
                  onChange={(value) =>
                    setLanguage((value as CodePracticeChoice) ?? 'auto')
                  }
                  allowDeselect={false}
                  data={[
                    { label: 'Decide for me', value: 'auto' },
                    { label: 'No code practice', value: 'none' },
                    { label: 'Python', value: 'python' },
                    { label: 'JavaScript', value: 'javascript' },
                  ]}
                />
              )}
              <Select
                label="Level"
                value={level}
                onChange={(value) =>
                  setLevel((value as LearnerLevel) ?? 'beginner')
                }
                allowDeselect={false}
                data={[
                  { label: 'Beginner', value: 'beginner' },
                  { label: 'Intermediate', value: 'intermediate' },
                  { label: 'Advanced', value: 'advanced' },
                ]}
              />
              <SizeSelect
                label="Units"
                max={10}
                value={numUnits}
                onChange={setNumUnits}
              />
              <SizeSelect
                label="Lessons per unit"
                max={8}
                value={lessonsPerUnit}
                onChange={setLessonsPerUnit}
              />
              <Textarea
                label="What should you be able to do by the end?"
                placeholder="Read a supply and demand chart and explain a price change"
                autosize
                minRows={2}
                maxLength={1000}
                value={learningGoals}
                onChange={(e) => setLearningGoals(e.currentTarget.value)}
              />
              <Stack gap={4}>
                <Text size="sm" fw={500}>
                  How do you like to read?
                </Text>
                <SegmentedControl
                  value={readingStyle}
                  onChange={(value) => setReadingStyle(value as ReadingStyle)}
                  data={[
                    { label: 'All at once', value: 'single' },
                    {
                      label: 'With quick questions',
                      value: 'interleaved',
                    },
                  ]}
                />
              </Stack>
              <Textarea
                label="Anything to add or skip?"
                placeholder="Use cooking examples. Skip the history."
                autosize
                minRows={2}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.currentTarget.value)}
              />
            </Stack>
          </Collapse>
          {error && (
            <Alert color="red" icon={<WarningCircleIcon weight="fill" />}>
              {error}
            </Alert>
          )}
          <Button type="submit" loading={submitting} size="lg">
            Make my course
          </Button>
        </Stack>
      </form>
    </Container>
  )
}
