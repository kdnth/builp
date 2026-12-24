import { Button, Loader, TextInput } from '@mantine/core'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ApiError,
  askHelp,
  getHelpStarters,
  type HelpAnswer,
  type HelpReply,
} from '../../lib/api'
import classes from './HelpChat.module.css'

// The API allows the same.
const MAX_LENGTH = 300
const EARLIER_QUESTIONS = 3

interface Turn {
  question: string
  /** null while we wait. */
  reply: HelpReply | null
  error?: string
}

/** Lines that start with "- " become a list. */
function AnswerText({ text }: { text: string }) {
  const lines = text.split('\n')
  const items = lines.filter((line) => line.startsWith('- '))
  if (items.length === 0) return <p>{text}</p>
  const first = lines.indexOf(items[0])
  return (
    <>
      <p>{lines.slice(0, first).join(' ')}</p>
      <ul>
        {items.map((item) => (
          <li key={item}>{item.slice(2)}</li>
        ))}
      </ul>
      <p>{lines.slice(first + items.length).join(' ')}</p>
    </>
  )
}

function Answer({ answer }: { answer: HelpAnswer }) {
  return (
    <>
      <AnswerText text={answer.text} />
      {answer.link && (
        <Link to={answer.link.to} className={classes.go}>
          {answer.link.label}
        </Link>
      )}
    </>
  )
}

function Reply({ turn, onSend }: { turn: Turn; onSend: () => void }) {
  const { reply, error } = turn
  if (!reply && !error) return <Loader size="sm" aria-label="Looking" />

  return (
    <>
      {error && <p>{error}</p>}
      {reply?.answers.map((answer) => (
        <Answer key={answer.id} answer={answer} />
      ))}
      {reply?.kind === 'unknown' && (
        <p>I don't have an answer for that one. A person might, though.</p>
      )}
      {reply?.kind === 'off_topic' && (
        <p>I only know about builp, so I can't help with that.</p>
      )}
      {reply?.kind !== 'off_topic' && reply?.answers[0]?.id !== 'hello' && (
        <button type="button" className={classes.send} onClick={onSend}>
          {reply?.kind === 'answer'
            ? 'Not what you meant? Ask a person'
            : 'Send it to us'}
        </button>
      )}
    </>
  )
}

export default function HelpChat({
  onAskPerson,
}: {
  /** Hands a question over to the message form. */
  onAskPerson: (question: string) => void
}) {
  const [starters, setStarters] = useState<HelpAnswer[]>([])
  const [turns, setTurns] = useState<Turn[]>([])
  const [question, setQuestion] = useState('')
  const last = useRef<HTMLLIElement>(null)
  const inputId = useId()
  const waiting = turns.some((turn) => !turn.reply && !turn.error)

  useEffect(() => {
    let cancelled = false
    getHelpStarters()
      .then((found) => {
        if (!cancelled) setStarters(found)
      })
      .catch(() => {
        // api.ts logged it. They can still type a question.
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    last.current?.scrollIntoView({ block: 'nearest' })
  }, [turns])

  function finish(result: Pick<Turn, 'reply' | 'error'>) {
    setTurns((all) =>
      all.map((turn, index) =>
        index === all.length - 1 ? { ...turn, ...result } : turn,
      ),
    )
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const asked = question.trim()
    if (!asked || waiting) return
    setQuestion('')
    setTurns((all) => [...all, { question: asked, reply: null }])
    try {
      const earlier = turns
        .slice(-EARLIER_QUESTIONS)
        .map((turn) => turn.question)
      finish({ reply: await askHelp(asked, earlier) })
    } catch (err) {
      finish({
        reply: null,
        error:
          err instanceof ApiError
            ? err.message
            : "That didn't go through. Check your connection and try again.",
      })
    }
  }

  const unasked = starters.filter(
    (starter) => !turns.some((turn) => turn.question === starter.question),
  )

  return (
    <section aria-label="Help chat" className={classes.chat}>
      <div role="log" aria-label="Questions and answers">
        <ol className={classes.turns}>
          {turns.map((turn, index) => (
            <li key={index} ref={index === turns.length - 1 ? last : undefined}>
              <p className={classes.asked}>{turn.question}</p>
              <div className={`sheet ${classes.reply}`}>
                <Reply turn={turn} onSend={() => onAskPerson(turn.question)} />
              </div>
            </li>
          ))}
        </ol>
      </div>
      {unasked.length > 0 && (
        <div className={classes.starters}>
          {unasked.map((starter) => (
            <button
              key={starter.id}
              type="button"
              disabled={waiting}
              onClick={() =>
                setTurns((all) => [
                  ...all,
                  {
                    question: starter.question,
                    reply: { kind: 'answer', answers: [starter] },
                  },
                ])
              }
            >
              {starter.question}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={(event) => void handleSubmit(event)}>
        <label htmlFor={inputId}>Ask how builp works</label>
        <div className={classes.ask}>
          <TextInput
            id={inputId}
            size="md"
            autoComplete="off"
            placeholder="Can I make a course about baking?"
            maxLength={MAX_LENGTH}
            value={question}
            onChange={(event) => setQuestion(event.currentTarget.value)}
          />
          <Button
            type="submit"
            size="md"
            disabled={!question.trim() || waiting}
          >
            Ask
          </Button>
        </div>
      </form>
    </section>
  )
}
