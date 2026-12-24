import { Stack, Text } from '@mantine/core'
import { useCallback, useEffect, useState } from 'react'
import type { InteractivePractice } from '../../types/interactivePractice'
import ActivityComponentRenderer from './ActivityComponentRenderer'

interface InteractivePracticeViewProps {
  view: InteractivePractice
  onAllActivitiesComplete?: (practiceId: string, allComplete: boolean) => void
}
export default function InteractivePracticeView({
  view,
  onAllActivitiesComplete,
}: InteractivePracticeViewProps) {
  const [completed, setCompleted] = useState<Record<string, boolean>>({})

  const handleActivityComplete = useCallback(
    (activityId: string, isComplete: boolean) => {
      setCompleted((prev) =>
        prev[activityId] === isComplete
          ? prev
          : { ...prev, [activityId]: isComplete },
      )
    },
    [],
  )

  const total = view.activities.length
  const completedCount = Object.values(completed).filter(Boolean).length
  const readyToProceed = total === 0 || completedCount === total

  useEffect(() => {
    onAllActivitiesComplete?.(view.id, readyToProceed)
  }, [readyToProceed, view.id, onAllActivitiesComplete])

  return (
    <Stack gap="lg">
      {view.activities.map((activity) => (
        <ActivityComponentRenderer
          key={activity.id}
          activity={activity}
          onComplete={handleActivityComplete}
        />
      ))}
      {total > 1 && (
        <Text size="sm" role="status">
          {readyToProceed
            ? 'Nice work! You finished them all.'
            : `${completedCount} of ${total} done`}
        </Text>
      )}
    </Stack>
  )
}
