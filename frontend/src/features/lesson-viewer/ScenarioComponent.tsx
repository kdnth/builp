import { Button, Group, Stack, Text } from '@mantine/core'
import { useEffect, useMemo, useRef, useState } from 'react'
import { shuffle } from '../../helpers/shuffle'
import type { Scenario, ScenarioScene } from '../../types/scenario'
import ActivityExplanation from './ActivityExplanation'
import ActivityHeader from './ActivityHeader'
import LessonMarkdown from './LessonMarkdown'
import classes from './Games.module.css'

function Scene({
  scene,
  picked,
  onPick,
}: {
  scene: ScenarioScene
  /** Indexes of the choices tried, in order. */
  picked: number[]
  onPick: (index: number) => void
}) {
  // Writers tend to put the best choice first.
  const order = useMemo(
    () => shuffle(scene.choices.map((_, index) => index)),
    [scene.choices],
  )
  const solved = picked.includes(scene.correctIndex)
  const latest = picked.at(-1)

  return (
    <Stack gap="sm">
      <Text component="div" className={classes.story}>
        <LessonMarkdown inline>{scene.text}</LessonMarkdown>
      </Text>
      <div className={classes.choices}>
        {order.map((index) => {
          const tried = picked.includes(index)
          const best = index === scene.correctIndex
          return (
            <button
              key={index}
              type="button"
              className={classes.choice}
              data-result={tried ? (best ? 'best' : 'poor') : undefined}
              // Not `disabled`, which would drop keyboard focus.
              aria-disabled={tried || solved}
              onClick={() => {
                if (!tried && !solved) onPick(index)
              }}
            >
              <LessonMarkdown inline>
                {scene.choices[index].text}
              </LessonMarkdown>
            </button>
          )
        })}
      </div>
      <div role="status">
        {latest !== undefined && (
          <div key={latest} className={classes.outcome}>
            <LessonMarkdown inline>
              {scene.choices[latest].outcome}
            </LessonMarkdown>
            {!solved && <p>Try something else.</p>}
          </div>
        )}
      </div>
    </Stack>
  )
}

/** A short story. Every choice has a consequence, and the best one moves it on. */
export default function ScenarioComponent({
  activity,
  onComplete,
}: {
  activity: Scenario
  onComplete: (activityId: string, isComplete: boolean) => void
}) {
  const { scenes } = activity
  const [current, setCurrent] = useState(0)
  const [picks, setPicks] = useState<number[][]>(() => scenes.map(() => []))
  const sceneRef = useRef<HTMLDivElement>(null)

  const solved = (index: number) =>
    picks[index].includes(scenes[index].correctIndex)
  const isLast = current === scenes.length - 1
  const finished = isLast && solved(current)
  const firstTries = scenes.filter(
    (scene, index) => picks[index][0] === scene.correctIndex,
  ).length

  useEffect(() => {
    onComplete(activity.id, finished)
  }, [finished, activity.id, onComplete])

  function goTo(index: number) {
    setCurrent(index)
    // The button that was pressed is gone, so move on to the new scene.
    requestAnimationFrame(() => sceneRef.current?.focus())
  }

  return (
    <section className={classes.activity}>
      <Stack gap="md">
        <ActivityHeader
          title="What would you do?"
          status={finished ? 'correct' : null}
          onRedo={() => {
            setPicks(scenes.map(() => []))
            goTo(0)
          }}
        />
        {activity.description && (
          <Text component="div" size="sm" c="dimmed">
            <LessonMarkdown inline>{activity.description}</LessonMarkdown>
          </Text>
        )}
        <Text component="div">
          <LessonMarkdown inline>{activity.setup}</LessonMarkdown>
        </Text>
        <div ref={sceneRef} tabIndex={-1} className={classes.scene}>
          {scenes.length > 1 && (
            <p className={classes.count}>
              Part {current + 1} of {scenes.length}
            </p>
          )}
          <Scene
            key={scenes[current].id}
            scene={scenes[current]}
            picked={picks[current]}
            onPick={(index) =>
              setPicks((all) =>
                all.map((tried, i) =>
                  i === current ? [...tried, index] : tried,
                ),
              )
            }
          />
        </div>
        {finished && (
          <Text fw={700}>
            {firstTries === scenes.length
              ? 'You made the best call every time.'
              : firstTries === 0
                ? 'You got there in the end.'
                : `You made the best call first in ${firstTries} of ${scenes.length} parts.`}
          </Text>
        )}
        <ActivityExplanation
          explanation={activity.explanation}
          show={finished}
        />
        {solved(current) && !isLast && (
          <Group>
            <Button onClick={() => goTo(current + 1)}>What happens next</Button>
          </Group>
        )}
      </Stack>
    </section>
  )
}
