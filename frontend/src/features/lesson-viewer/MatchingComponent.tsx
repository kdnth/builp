import { Button, Grid, Group, Stack, Text } from '@mantine/core'
import type { Matching } from '../../types/matching'
import { useEffect, useState } from 'react'
import { shuffle } from '../../helpers/shuffle'
import type { ActivityStatus } from '../../types/activityStatus'
import {
  failedMessages,
  passedMessages,
  pickRandomMessage,
} from '../../helpers/activityMessages'
import ActivityHeader from './ActivityHeader'
import ActivityAlert from './ActivityAlert'
import ActivityExplanation from './ActivityExplanation'
import MatchingTile from './activity-components/MatchingTile'
import classes from './Lesson.module.css'

interface MatchingComponentProps {
  activity: Matching
  onComplete: (activityId: string, isComplete: boolean) => void
}

interface Tile {
  id: string
  label: string
}

interface Match {
  termId: string | null
  definitionId: string | null
}
const emptyMatch: Match = {
  termId: null,
  definitionId: null,
}

function buildTiles(pairs: Matching['pairs'], key: 'term' | 'definition') {
  return shuffle(pairs.map((p) => ({ id: p.id, label: p[key] })))
}

/** By what the tiles say: two of them can say the same. */
function isPair(
  pairs: Matching['pairs'],
  termId: string,
  definitionId: string,
): boolean {
  const term = pairs.find((pair) => pair.id === termId)?.term
  const definition = pairs.find((pair) => pair.id === definitionId)?.definition
  return pairs.some(
    (pair) => pair.term === term && pair.definition === definition,
  )
}

export default function MatchingComponent({
  activity,
  onComplete,
}: MatchingComponentProps) {
  const [selection, setSelection] = useState<Match>(emptyMatch)
  const [incorrectSelection, setIncorrectSelection] =
    useState<Match>(emptyMatch)
  // Apart, because two pairs can share a definition, and then either tile is
  // right.
  const [matchedTermIds, setMatchedTermIds] = useState<Set<string>>(new Set())
  const [matchedDefinitionIds, setMatchedDefinitionIds] = useState<Set<string>>(
    new Set(),
  )
  const [status, setStatus] = useState<ActivityStatus>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [attempts, setAttempts] = useState(0)

  const [termTiles, setTermTiles] = useState<Tile[]>(() =>
    buildTiles(activity.pairs, 'term'),
  )
  const [definitionTiles, setDefinitionTiles] = useState<Tile[]>(() =>
    buildTiles(activity.pairs, 'definition'),
  )

  const maxAttempts = 3
  const revealed = status === 'revealed'
  const isComplete = matchedTermIds.size === activity.pairs.length

  useEffect(() => {
    onComplete(activity.id, isComplete)
  }, [isComplete, activity.id, onComplete])

  const handleTermTileClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (matchedTermIds.has(e.currentTarget.value)) return
    setIncorrectSelection(emptyMatch)
    setStatus(null)
    setMessage(null)

    const newSelection = {
      termId: e.currentTarget.value,
      definitionId: selection.definitionId,
    }

    setSelection(newSelection)
    checkMatch(newSelection)
  }

  const handleDefinitionTileClick = (
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (matchedDefinitionIds.has(e.currentTarget.value)) return
    setIncorrectSelection(emptyMatch)
    setStatus(null)
    setMessage(null)

    const newSelection = {
      termId: selection.termId,
      definitionId: e.currentTarget.value,
    }
    setSelection(newSelection)
    checkMatch(newSelection)
  }

  const handleIncorrectMatch = (selection: Match) => {
    setIncorrectSelection(selection)
    setSelection(emptyMatch)
    setStatus('incorrect')
    setMessage(pickRandomMessage(failedMessages))
    setAttempts((prev) => prev + 1)
  }

  const handleMatch = (selection: Match) => {
    if (selection.termId === null || selection.definitionId === null) return

    const next = new Set(matchedTermIds).add(selection.termId)
    setMatchedTermIds(next)
    setMatchedDefinitionIds(
      new Set(matchedDefinitionIds).add(selection.definitionId),
    )
    setSelection(emptyMatch)

    if (next.size === activity.pairs.length) {
      setStatus('correct')
      setMessage(pickRandomMessage(passedMessages))
    }
  }

  const checkMatch = (selection: Match) => {
    if (selection.definitionId === null || selection.termId === null) {
      return
    } else if (
      isPair(activity.pairs, selection.termId, selection.definitionId)
    ) {
      handleMatch(selection)
    } else {
      handleIncorrectMatch(selection)
    }
  }

  function handleShowAnswer() {
    const all = new Set(activity.pairs.map((p) => p.id))
    setMatchedTermIds(all)
    setMatchedDefinitionIds(all)
    setSelection(emptyMatch)
    setIncorrectSelection(emptyMatch)
    setStatus('revealed')
    setMessage("Here's the answer.")
  }

  function handleRedo() {
    setSelection(emptyMatch)
    setIncorrectSelection(emptyMatch)
    setMatchedTermIds(new Set())
    setMatchedDefinitionIds(new Set())
    setStatus(null)
    setMessage(null)
    setAttempts(0)
    setTermTiles(buildTiles(activity.pairs, 'term'))
    setDefinitionTiles(buildTiles(activity.pairs, 'definition'))
  }

  return (
    <section className={classes.activity}>
      <Stack gap={'md'}>
        <ActivityHeader
          title="Match them up"
          status={status}
          onRedo={handleRedo}
        />
        <Text>
          {activity.description != null
            ? activity.description
            : 'Tap one on each side to pair them.'}
        </Text>

        <Grid gap="sm">
          <Grid.Col span={5}>
            <Stack gap={'sm'}>
              {termTiles.map((t) => (
                <MatchingTile
                  key={t.id}
                  id={t.id}
                  label={t.label}
                  isMatched={matchedTermIds.has(t.id)}
                  isSelected={t.id === selection.termId}
                  isIncorrect={t.id === incorrectSelection.termId}
                  revealed={revealed}
                  onClick={handleTermTileClick}
                />
              ))}
            </Stack>
          </Grid.Col>
          <Grid.Col span={7}>
            <Stack gap={'sm'}>
              {definitionTiles.map((t) => (
                <MatchingTile
                  key={t.id}
                  id={t.id}
                  label={t.label}
                  isMatched={matchedDefinitionIds.has(t.id)}
                  isSelected={t.id === selection.definitionId}
                  isIncorrect={t.id === incorrectSelection.definitionId}
                  revealed={revealed}
                  onClick={handleDefinitionTileClick}
                />
              ))}
            </Stack>
          </Grid.Col>
        </Grid>
        <ActivityAlert status={status} message={message} />
        <ActivityExplanation
          explanation={activity.explanation}
          show={isComplete || revealed}
        />
        {!isComplete && attempts >= maxAttempts && (
          <Group gap="xs">
            <Button variant="outline" color="yellow" onClick={handleShowAnswer}>
              Show me the answer
            </Button>
          </Group>
        )}
      </Stack>
    </section>
  )
}
