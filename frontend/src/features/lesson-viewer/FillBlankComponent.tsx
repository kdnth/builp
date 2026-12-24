import { Button, Group, Stack, Text } from '@mantine/core'
import type { FillBlank } from '../../types/fillBlank'
import { useEffect, useState } from 'react'
import type { ActivityStatus } from '../../types/activityStatus'
import {
  failedMessages,
  passedMessages,
  pickRandomMessage,
} from '../../helpers/activityMessages'
import { isAccepted } from '../../helpers/answers'
import ActivityHeader from './ActivityHeader'
import ActivityAlert from './ActivityAlert'
import ActivityExplanation from './ActivityExplanation'
import BlankText from './BlankText'
import LessonMarkdown from './LessonMarkdown'
import classes from './Lesson.module.css'

interface FillBlankComponentProps {
  activity: FillBlank
  onComplete: (activityId: string, isComplete: boolean) => void
}
export default function FillBlankComponent({
  activity,
  onComplete,
}: FillBlankComponentProps) {
  const blanks = [...activity.blanks].sort((a, b) => a.position - b.position)

  const [answers, setAnswers] = useState<string[]>(() =>
    Array(blanks.length).fill(''),
  )
  const [results, setResults] = useState<boolean[] | null>(null)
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

  function handleChange(idx: number, value: string) {
    const next = [...answers]
    next[idx] = value
    setAnswers(next)
    setResults(null)
    setStatus(null)
    setMessage(null)
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const next = blanks.map((blank, idx) =>
      isAccepted(answers[idx], blank.accepted),
    )
    const isCorrect = next.every(Boolean)
    setResults(next)
    setStatus(isCorrect ? 'correct' : 'incorrect')
    setMessage(pickRandomMessage(isCorrect ? passedMessages : failedMessages))
    if (!isCorrect) {
      setAttempts((prev) => prev + 1)
    }
  }

  function handleShowAnswer() {
    setAnswers(blanks.map((blank) => blank.accepted[0]))
    setResults(blanks.map(() => true))
    setStatus('revealed')
    setMessage("Here's the answer.")
  }

  function handleRedo() {
    setAnswers(Array(blanks.length).fill(''))
    setResults(null)
    setStatus(null)
    setMessage(null)
    setAttempts(0)
  }

  return (
    <section className={classes.activity}>
      <Stack component="form" gap={'md'} onSubmit={handleSubmit}>
        <ActivityHeader
          title="Fill in the blank"
          status={status}
          onRedo={handleRedo}
        />
        {activity.description && (
          <Text component="div">
            <LessonMarkdown inline>{activity.description}</LessonMarkdown>
          </Text>
        )}
        <BlankText
          text={activity.text}
          answers={answers}
          results={results}
          revealed={revealed}
          disabled={resolved}
          onChange={handleChange}
        />
        <ActivityAlert status={status} message={message} />
        <ActivityExplanation
          explanation={activity.explanation}
          show={resolved}
        />
        <Group gap="xs">
          <Button
            disabled={resolved || answers.some((a) => a.trim() === '')}
            type="submit"
            color={
              status === 'incorrect' ? 'red' : passed ? 'green' : undefined
            }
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
