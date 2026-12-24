import { Button, Group, Stack, Text } from '@mantine/core'
import type { MultipleChoice } from '../../types/multipleChoice'
import { useEffect, useId, useState } from 'react'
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
import classes from './Lesson.module.css'

interface MultipleChoiceComponentProps {
  activity: MultipleChoice
  onComplete: (activityId: string, isComplete: boolean) => void
}
export default function MultipleChoiceComponent({
  activity,
  onComplete,
}: MultipleChoiceComponentProps) {
  const questionId = useId()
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

  function handlePick(next: string) {
    setStatus(null)
    setMessage(null)
    setValue(next)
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

  const pickedColor =
    status === 'incorrect'
      ? 'red'
      : passed
        ? 'green'
        : revealed
          ? 'yellow'
          : undefined

  return (
    <section className={classes.activity}>
      <Stack gap={'md'} justify="center">
        <ActivityHeader title="Pick one" status={status} onRedo={handleRedo} />
        {activity.passage && (
          <div className={classes.passage}>
            <LessonMarkdown>{activity.passage}</LessonMarkdown>
          </div>
        )}
        <Text component="div" id={questionId} className={classes.question}>
          <LessonMarkdown inline>{activity.question}</LessonMarkdown>
        </Text>
        <fieldset
          className={classes.options}
          disabled={resolved}
          aria-labelledby={questionId}
          style={
            pickedColor &&
            ({
              '--picked': `var(--mantine-color-${pickedColor}-filled)`,
              '--picked-text': 'var(--status-text)',
            } as React.CSSProperties)
          }
        >
          {activity.options.map((option, idx) => (
            <label key={idx} className={classes.option}>
              <input
                type="radio"
                name={questionId}
                value={idx}
                checked={value === idx.toString()}
                onChange={() => handlePick(idx.toString())}
              />
              <span>{questionLabels[idx]}</span>
              <span>
                <LessonMarkdown inline>{option}</LessonMarkdown>
              </span>
            </label>
          ))}
        </fieldset>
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
            color={pickedColor}
            styles={{
              root: resolved
                ? {
                    cursor: 'default',
                    backgroundColor: `var(--mantine-color-${passed ? 'green' : 'yellow'}-filled)`,
                    color: 'var(--status-text)',
                    border: 'none',
                  }
                : undefined,
            }}
          >
            {passed ? 'Correct!' : revealed ? 'Answer shown' : 'Check it'}
          </Button>
          {!resolved && attempts >= maxAttempts && (
            <Button variant="outline" color="yellow" onClick={handleShowAnswer}>
              Show me the answer
            </Button>
          )}
        </Group>
      </Stack>
    </section>
  )
}
