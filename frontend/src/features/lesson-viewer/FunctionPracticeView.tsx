import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import { useRef, useState } from 'react'
import CodeEditor from '../code-editor/CodeEditor'
import type {
  FunctionTestResult,
  LineDiagnostic,
  LogEntry,
} from '../code-runner/types'
import { useCodeRunner } from '../code-runner/useCodeRunner'
import type { CodePractice } from '../../types/codePractice'
import type { ActivityStatus } from '../../types/activityStatus'
import {
  failedMessages,
  passedMessages,
  pickRandomMessage,
} from '../../helpers/activityMessages'
import {
  buildStarterCode,
  parseFunctionSignature,
} from '../../helpers/functionSignature'
import { loadDraft, saveDraft } from '../../helpers/readingPlace'
import { useReaderKey } from '../../hooks/useReaderKey'
import ActivityHeader from './ActivityHeader'
import ActivityAlert from './ActivityAlert'
import ConsolePanel from './ConsolePanel'
import LessonMarkdown from './LessonMarkdown'
import classes from './Lesson.module.css'

type FunctionPractice = Extract<CodePractice, { type: 'function' }>

interface FunctionPracticeViewProps {
  view: FunctionPractice
}

function formatCall(functionName: string, input: unknown[]) {
  return `${functionName}(${input.map((i) => JSON.stringify(i)).join(', ')})`
}

function formatResultLine(result: FunctionTestResult, functionName: string) {
  const call = formatCall(functionName, result.testCase.input)
  if (result.error) {
    return `${call} → Error: ${result.error}`
  }
  return `${call} → ${JSON.stringify(result.actualOutput)} (expected ${JSON.stringify(result.testCase.expectedOutput)})`
}

export default function FunctionPracticeView({
  view,
}: FunctionPracticeViewProps) {
  const starterCode = buildStarterCode(view.functionSignature, view.language)
  const { name: functionName } = parseFunctionSignature(view.functionSignature)

  const draftKey = `${useReaderKey()}:code:${view.id}`
  const [code, setCode] = useState(() => loadDraft(draftKey) ?? starterCode)
  const [status, setStatus] = useState<ActivityStatus>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [results, setResults] = useState<FunctionTestResult[] | null>(null)
  const [diagnostics, setDiagnostics] = useState<LineDiagnostic[]>([])
  const [consoleOutput, setConsoleOutput] = useState<{
    logs: LogEntry[]
    truncated: boolean
  } | null>(null)
  const { run, running, runnerState, retry } = useCodeRunner(view.language)
  const isPython = view.language === 'python'
  const runnerStarting = isPython && runnerState.status === 'loading'
  const runnerFailed = runnerState.status === 'failed'
  // Redo during a run makes that run stale, so its result is ignored.
  const runToken = useRef(0)

  const passed = status === 'correct'

  function handleChange(next: string) {
    setCode(next)
    saveDraft(draftKey, next === starterCode ? null : next)
  }

  async function handleRun() {
    const token = ++runToken.current
    const outcome = await run(code, functionName, view.testSuite)
    if (token !== runToken.current) return
    setResults(outcome.results)
    setDiagnostics(outcome.diagnostics)
    setConsoleOutput({ logs: outcome.logs, truncated: outcome.logsTruncated })
    setStatus(outcome.allPassed ? 'correct' : 'incorrect')
    setMessage(
      pickRandomMessage(outcome.allPassed ? passedMessages : failedMessages),
    )
  }

  function handleRedo() {
    runToken.current += 1
    handleChange(starterCode)
    setStatus(null)
    setMessage(null)
    setResults(null)
    setDiagnostics([])
    setConsoleOutput(null)
  }

  return (
    <section className={classes.activity}>
      <Stack gap="sm">
        <ActivityHeader
          title="Write a function"
          status={status}
          onRedo={handleRedo}
          extra={<Text size="sm">{isPython ? 'Python' : 'JavaScript'}</Text>}
        />
        <LessonMarkdown>{view.description}</LessonMarkdown>
        <CodeEditor
          value={code}
          onChange={handleChange}
          language={view.language}
          readOnly={passed}
          diagnostics={diagnostics}
        />
        {results && (
          <Stack gap={4}>
            {results.map((result, idx) => (
              <Text
                key={idx}
                size="sm"
                c={result.passed ? 'green' : 'red'}
                ff="monospace"
                style={{ overflowWrap: 'anywhere' }}
              >
                {result.passed ? '✓' : '✗'}{' '}
                {formatResultLine(result, functionName)}
              </Text>
            ))}
          </Stack>
        )}
        {consoleOutput && (
          <ConsolePanel
            logs={consoleOutput.logs}
            truncated={consoleOutput.truncated}
            labelForTest={(index) =>
              `Test ${index + 1}: ${formatCall(functionName, view.testSuite[index].input)}`
            }
          />
        )}
        <ActivityAlert status={status} message={message} />
        {runnerFailed && (
          <Alert color="red" title="Your code can't run right now">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">
                Something didn't load. Check your connection and try again.
              </Text>
              <Button size="xs" variant="light" color="red" onClick={retry}>
                Try again
              </Button>
            </Stack>
          </Alert>
        )}
        <Group justify="flex-end">
          <Button
            disabled={passed || runnerStarting || runnerFailed}
            loading={running}
            onClick={handleRun}
            color={
              status === 'incorrect' ? 'red' : passed ? 'green' : undefined
            }
            styles={{
              root: passed
                ? {
                    cursor: 'default',
                    backgroundColor: 'var(--mantine-color-green-filled)',
                    color: 'var(--status-text)',
                    border: 'none',
                  }
                : undefined,
            }}
          >
            {passed
              ? 'It works!'
              : runnerStarting
                ? runnerState.restarting
                  ? 'Restarting Python...'
                  : 'Getting Python ready...'
                : 'Try it'}
          </Button>
        </Group>
      </Stack>
    </section>
  )
}
