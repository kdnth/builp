import {
  Button,
  Chip,
  ChipGroup,
  Group,
  Paper,
  Stack,
  Text,
} from '@mantine/core'
import type { MultipleChoice } from '../../types/multipleChoice'
import { useEffect, useState } from 'react'
import type { ActivityStatus } from '../../types/activityStatus'
import {
  failedMessages,
  passedMessages,
  pickRandomMessage,
} from '../../helpers/activityMessages'
import ActivityHeader from './ActivityHeader'
import ActivityAlert from './ActivityAlert'
import ActivityExplanation from './ActivityExplanation'
import LessonMarkdown from './LessonMarkdown'

interface MultipleChoiceComponentProps {
  activity: MultipleChoice
  onComplete: (activityId: string, isComplete: boolean) => void
}
export default function MultipleChoiceComponent({
  activity,
  onComplete,
}: MultipleChoiceComponentProps) {
  const [value, setValue] = useState<string | null>(null)
  const [status, setStatus] = useState<ActivityStatus>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [attempts, setAttempts] = useState(0)

  const maxAttempts = 3
  const passed = status === 'correct'
  const revealed = status === 'revealed'
  const resolved = passed || revealed

  useEffect(() => {
    onComplete(activity.id, resolved)
  }, [resolved, activity.id, onComplete])

  const handleChipClick = (event: React.MouseEvent<HTMLInputElement>) => {
    setStatus(null)
    setMessage(null)
    setValue(
      event.currentTarget.value === value ? null : event.currentTarget.value,
    )
  }

  const questionLabels = activity.options.map((_, idx) =>
    String.fromCharCode(65 + idx),
  )

  function handleSubmit() {
    const isCorrect =
      value !== null && Number.parseInt(value) === activity.correctIndex
    setStatus(isCorrect ? 'correct' : 'incorrect')
    setMessage(pickRandomMessage(isCorrect ? passedMessages : failedMessages))
    if (!isCorrect) {
      setAttempts((prev) => prev + 1)
    }
  }

  function handleShowAnswer() {
    setValue(activity.correctIndex.toString())
    setStatus('revealed')
    setMessage(
      `Here's the answer: ${questionLabels[activity.correctIndex]}. ${activity.options[activity.correctIndex]}`,
    )
  }

  function handleRedo() {
    setValue(null)
    setStatus(null)
    setMessage(null)
    setAttempts(0)
  }

  const chipColor =
    status === 'incorrect'
      ? 'red'
      : passed
        ? 'green'
        : revealed
          ? 'yellow'
          : undefined

  return (
    <Paper withBorder radius="md" p={{ base: 'sm', sm: 'lg' }}>
      <Stack gap={'md'} justify="center">
        <ActivityHeader title="Pick one" status={status} onRedo={handleRedo} />
        {activity.passage && (
          <Paper
            withBorder
            radius="md"
            p="md"
            bg="var(--mantine-color-default-hover)"
          >
            <LessonMarkdown>{activity.passage}</LessonMarkdown>
          </Paper>
        )}
        <Text component="div">
          <LessonMarkdown inline>{activity.question}</LessonMarkdown>
        </Text>
        <ChipGroup value={value} onChange={setValue}>
          {activity.options.map((o, idx) => {
            const isSelected = value === idx.toString()
            return (
              <Chip
                key={idx}
                value={idx.toString()}
                onClick={handleChipClick}
                icon={null}
                color={chipColor}
                disabled={resolved}
                styles={{
                  // Options can be whole sentences, so they wrap.
                  label: {
                    height: 'auto',
                    minHeight: 32,
                    paddingBlock: 6,
                    lineHeight: 1.4,
                    whiteSpace: 'normal',
                    ...(resolved && {
                      cursor: 'default',
                      backgroundColor: isSelected
                        ? `var(--mantine-color-${passed ? 'green' : 'yellow'}-filled)`
                        : 'transparent',
                      color: isSelected
                        ? 'var(--mantine-color-white)'
                        : 'var(--mantine-color-text)',
                    }),
                  },
                }}
              >
                {questionLabels[idx]}.{' '}
                <LessonMarkdown inline>{o}</LessonMarkdown>
              </Chip>
            )
          })}
        </ChipGroup>
        <ActivityAlert status={status} message={message} />
        {resolved && activity.optionExplanations && (
          <Stack gap={4}>
            {activity.options.map((_option, idx) => (
              <Text
                key={idx}
                size="sm"
                c={idx === activity.correctIndex ? undefined : 'dimmed'}
              >
                {questionLabels[idx]}.{' '}
                <LessonMarkdown inline>
                  {activity.optionExplanations?.[idx] ?? ''}
                </LessonMarkdown>
              </Text>
            ))}
          </Stack>
        )}
        <ActivityExplanation
          explanation={activity.explanation}
          show={resolved}
        />
        <Group gap="xs">
          <Button
            disabled={value === null || resolved}
            onClick={handleSubmit}
            color={chipColor}
            styles={{
              root: resolved
                ? {
                    cursor: 'default',
                    backgroundColor: `var(--mantine-color-${passed ? 'green' : 'yellow'}-filled)`,
                    color: 'var(--mantine-color-white)',
                    border: 'none',
                  }
                : undefined,
            }}
          >
            {passed
              ? 'Correct!'
              : revealed
                ? 'Answer shown'
                : 'Check my answer'}
          </Button>
          {!resolved && attempts >= maxAttempts && (
            <Button variant="outline" color="yellow" onClick={handleShowAnswer}>
              Show me the answer
            </Button>
          )}
        </Group>
      </Stack>
    </Paper>
  )
}
