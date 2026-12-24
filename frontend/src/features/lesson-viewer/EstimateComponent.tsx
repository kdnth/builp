import { ActionIcon, Button, Group, Slider, Stack, Text } from '@mantine/core'
import { MinusIcon, PlusIcon } from '@phosphor-icons/react'
import { useEffect, useId, useState } from 'react'
import {
  isWarm,
  judgeGuess,
  snapTo,
  startingGuess,
  withUnit,
} from '../../helpers/estimate'
import type { ActivityStatus } from '../../types/activityStatus'
import type { Estimate } from '../../types/estimate'
import ActivityAlert from './ActivityAlert'
import ActivityExplanation from './ActivityExplanation'
import ActivityHeader from './ActivityHeader'
import LessonMarkdown from './LessonMarkdown'
import classes from './Games.module.css'

const MAX_GUESSES = 3

/** Guess a number on a slider. Nobody is expected to know it, so after three
 * guesses the answer is shown and the lesson goes on. */
export default function EstimateComponent({
  activity,
  onComplete,
}: {
  activity: Estimate
  onComplete: (activityId: string, isComplete: boolean) => void
}) {
  const { min, max, step, answer, unit } = activity
  const questionId = useId()
  const snap = (value: number) => snapTo(activity, value)
  const start = startingGuess(activity)
  const [value, setValue] = useState(start)
  const [guesses, setGuesses] = useState<number[]>([])
  const last = guesses.at(-1)
  const passed = last !== undefined && judgeGuess(last, activity) === 'right'
  const revealed = !passed && guesses.length >= MAX_GUESSES
  const resolved = passed || revealed
  const status: ActivityStatus = passed
    ? 'correct'
    : revealed
      ? 'revealed'
      : last === undefined
        ? null
        : 'incorrect'

  useEffect(() => {
    onComplete(activity.id, resolved)
  }, [resolved, activity.id, onComplete])

  function feedback(): string | null {
    if (last === undefined) return null
    const truth = withUnit(answer, unit)
    if (passed) {
      return last === answer
        ? `Exactly right: ${truth}.`
        : `Close enough! It's ${truth}.`
    }
    if (revealed) return `It's ${truth}. You ended on ${withUnit(last, unit)}.`
    const direction =
      judgeGuess(last, activity) === 'low' ? 'too low' : 'too high'
    const left = MAX_GUESSES - guesses.length
    return `${withUnit(last, unit)} is ${direction}${
      isWarm(last, activity) ? ", but you're close" : ''
    }. ${left} ${left === 1 ? 'guess' : 'guesses'} left.`
  }

  return (
    <section className={classes.activity}>
      <Stack gap="md">
        <ActivityHeader
          title="Take a guess"
          status={status}
          onRedo={() => {
            setGuesses([])
            setValue(start)
          }}
        />
        {activity.description && (
          <Text component="div" size="sm" c="dimmed">
            <LessonMarkdown inline>{activity.description}</LessonMarkdown>
          </Text>
        )}
        <Text component="div" id={questionId} className={classes.question}>
          <LessonMarkdown inline>{activity.question}</LessonMarkdown>
        </Text>
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <ActionIcon
            variant="outline"
            color="gray"
            size={44}
            aria-label="A little lower"
            disabled={resolved || value <= min}
            onClick={() => setValue(snap(value - step))}
          >
            <MinusIcon size={18} />
          </ActionIcon>
          <div className={classes.guess} aria-hidden>
            {withUnit(value, unit)}
          </div>
          <ActionIcon
            variant="outline"
            color="gray"
            size={44}
            aria-label="A little higher"
            disabled={resolved || value >= max}
            onClick={() => setValue(snap(value + step))}
          >
            <PlusIcon size={18} />
          </ActionIcon>
        </Group>
        <div className={classes.slider}>
          <Slider
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(next) => setValue(snap(next))}
            disabled={resolved}
            label={null}
            size="lg"
            thumbSize={30}
            thumbLabel="Your guess"
            thumbProps={{
              'aria-describedby': questionId,
              'aria-valuetext': withUnit(value, unit),
            }}
            marks={[
              ...guesses.map((guess) => ({ value: guess })),
              ...(resolved ? [{ value: answer }] : []),
            ]}
          />
          <div className={classes.ends}>
            <span>{withUnit(min, unit)}</span>
            <span>{withUnit(max, unit)}</span>
          </div>
        </div>
        <div role="status">
          <ActivityAlert status={status} message={feedback()} />
        </div>
        <ActivityExplanation
          explanation={activity.explanation}
          show={resolved}
        />
        {!resolved && (
          <Group>
            <Button
              disabled={guesses.includes(value)}
              onClick={() => setGuesses((all) => [...all, value])}
            >
              Lock it in
            </Button>
          </Group>
        )}
      </Stack>
    </section>
  )
}
