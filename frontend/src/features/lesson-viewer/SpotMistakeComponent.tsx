import { Button, Group, Stack, Text } from '@mantine/core'
import { useEffect, useState } from 'react'
import {
  passedMessages,
  pickRandomMessage,
} from '../../helpers/activityMessages'
import type { ActivityStatus } from '../../types/activityStatus'
import type { SpotMistake } from '../../types/spotMistake'
import ActivityAlert from './ActivityAlert'
import ActivityExplanation from './ActivityExplanation'
import ActivityHeader from './ActivityHeader'
import LessonMarkdown from './LessonMarkdown'
import classes from './Games.module.css'

const MAX_ATTEMPTS = 3

/** A passage with one wrong sentence in it. Tap to call it out. */
export default function SpotMistakeComponent({
  activity,
  onComplete,
}: {
  activity: SpotMistake
  onComplete: (activityId: string, isComplete: boolean) => void
}) {
  const [cleared, setCleared] = useState<number[]>([])
  const [status, setStatus] = useState<ActivityStatus>(null)
  const [message, setMessage] = useState<string | null>(null)
  const resolved = status === 'correct' || status === 'revealed'

  useEffect(() => {
    onComplete(activity.id, resolved)
  }, [resolved, activity.id, onComplete])

  function handlePick(index: number) {
    if (resolved || cleared.includes(index)) return
    if (index === activity.mistakeIndex) {
      setStatus('correct')
      setMessage(pickRandomMessage(passedMessages))
      return
    }
    setCleared((all) => [...all, index])
    setStatus('incorrect')
    setMessage('That one is right. Keep looking.')
  }

  return (
    <section className={classes.activity}>
      <Stack gap="md">
        <ActivityHeader
          title="Find the mistake"
          status={status}
          onRedo={() => {
            setCleared([])
            setStatus(null)
            setMessage(null)
          }}
        />
        <Text component="div" size="sm" c="dimmed">
          <LessonMarkdown inline>
            {activity.description || 'One of these is wrong. Tap it.'}
          </LessonMarkdown>
        </Text>
        <div className={classes.passage}>
          {activity.segments.map((segment, index) => {
            const isMistake = resolved && index === activity.mistakeIndex
            const isCleared = cleared.includes(index)
            return (
              <button
                key={index}
                type="button"
                className={classes.segment}
                data-result={
                  isMistake ? 'mistake' : isCleared ? 'fine' : undefined
                }
                aria-disabled={resolved || isCleared}
                onClick={() => handlePick(index)}
              >
                {isMistake ? (
                  <>
                    <del>
                      <LessonMarkdown inline>{segment}</LessonMarkdown>
                    </del>
                    <ins>
                      <LessonMarkdown inline>
                        {activity.correction}
                      </LessonMarkdown>
                    </ins>
                  </>
                ) : (
                  <LessonMarkdown inline>{segment}</LessonMarkdown>
                )}
              </button>
            )
          })}
        </div>
        <div role="status">
          <ActivityAlert status={status} message={message} />
        </div>
        <ActivityExplanation
          explanation={activity.explanation}
          show={resolved}
        />
        {!resolved && cleared.length >= MAX_ATTEMPTS && (
          <Group>
            <Button
              variant="outline"
              color="yellow"
              onClick={() => {
                setStatus('revealed')
                setMessage('Here is the one that was wrong, put right.')
              }}
            >
              Show me the answer
            </Button>
          </Group>
        )}
      </Stack>
    </section>
  )
}
