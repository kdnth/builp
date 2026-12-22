import {
  Button,
  Group,
  Menu,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import type { CodePractice } from '../../types/codePractice'
import type { InteractivePractice } from '../../types/interactivePractice'
import type { LessonPage } from '../../types/lessonPage'
import type { WrittenLesson } from '../../types/writtenLesson'
import LessonMarkdown from '../lesson-viewer/LessonMarkdown'
import ActivityEditor from './ActivityEditor'
import { RowActions } from './fields'
import {
  ADDABLE_ACTIVITIES,
  moveItem,
  newActivity,
  removeAt,
  replaceAt,
  setTestExpected,
  setTestInput,
  testExpectedError,
  testInputError,
  type AddableActivityType,
  type DraftTestCase,
} from './model'

interface EditorProps<T> {
  value: T
  onChange: (next: T) => void
}

const monospace = {
  input: { fontFamily: 'var(--mantine-font-family-monospace)' },
}

function WrittenEditor({ value, onChange }: EditorProps<WrittenLesson>) {
  const [mode, setMode] = useState('write')
  return (
    <Stack gap="sm">
      <TextInput
        label="Page title"
        value={value.title}
        onChange={(e) => onChange({ ...value, title: e.currentTarget.value })}
      />
      <SegmentedControl
        aria-label="Write or preview"
        value={mode}
        onChange={setMode}
        data={[
          { value: 'write', label: 'Write' },
          { value: 'preview', label: 'Preview' },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />
      {mode === 'write' ? (
        <Textarea
          label="Text"
          description="For formatting, type **bold**, # heading, or - list. Preview shows how it looks."
          autosize
          minRows={8}
          maxRows={24}
          value={value.markdown}
          onChange={(e) =>
            onChange({ ...value, markdown: e.currentTarget.value })
          }
        />
      ) : (
        <Paper withBorder radius="md" p="md">
          <LessonMarkdown>{value.markdown}</LessonMarkdown>
        </Paper>
      )}
    </Stack>
  )
}

function ActivitiesEditor({
  value,
  onChange,
}: EditorProps<InteractivePractice>) {
  const { activities } = value
  const setActivities = (next: InteractivePractice['activities']) =>
    onChange({ ...value, activities: next })

  return (
    <Stack gap="md">
      <TextInput
        label="Page title"
        value={value.title}
        onChange={(e) => onChange({ ...value, title: e.currentTarget.value })}
      />
      {activities.map((activity, index) => (
        <Paper key={activity.id} withBorder radius="md" p="sm">
          <Stack gap="xs">
            <Group justify="space-between" wrap="nowrap">
              <Text fw={600} size="sm">
                {index + 1}.{' '}
                {activity.type === 'fillBlank'
                  ? 'Fill in the blank'
                  : ADDABLE_ACTIVITIES[activity.type]}
              </Text>
              <RowActions
                name={`activity ${index + 1}`}
                index={index}
                count={activities.length}
                onMove={(by) => setActivities(moveItem(activities, index, by))}
                onRemove={
                  activities.length > 1
                    ? () => setActivities(removeAt(activities, index))
                    : undefined
                }
              />
            </Group>
            <ActivityEditor
              value={activity}
              onChange={(next) =>
                setActivities(replaceAt(activities, index, next))
              }
            />
          </Stack>
        </Paper>
      ))}
      <Menu position="bottom-start">
        <Menu.Target>
          <Button
            variant="light"
            size="xs"
            leftSection={<PlusIcon size={14} />}
            style={{ alignSelf: 'flex-start' }}
          >
            Add activity
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {Object.entries(ADDABLE_ACTIVITIES).map(([type, label]) => (
            <Menu.Item
              key={type}
              onClick={() =>
                setActivities([
                  ...activities,
                  newActivity(type as AddableActivityType),
                ])
              }
            >
              {label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </Stack>
  )
}

function CodeEditorFields({ value, onChange }: EditorProps<CodePractice>) {
  const title = (
    <TextInput
      label="Page title"
      value={value.title}
      onChange={(e) => onChange({ ...value, title: e.currentTarget.value })}
    />
  )

  if (value.type === 'component') {
    return (
      <Stack gap="sm">
        {title}
        {Object.entries(value.starterFiles).map(([path, code]) => (
          <Textarea
            key={path}
            label={path}
            autosize
            minRows={4}
            maxRows={24}
            styles={monospace}
            value={code}
            onChange={(e) =>
              onChange({
                ...value,
                starterFiles: {
                  ...value.starterFiles,
                  [path]: e.currentTarget.value,
                },
              })
            }
          />
        ))}
      </Stack>
    )
  }

  const tests: DraftTestCase[] = value.testSuite
  const setTests = (testSuite: DraftTestCase[]) =>
    onChange({ ...value, testSuite })

  return (
    <Stack gap="sm">
      {title}
      <SegmentedControl
        aria-label="Language"
        value={value.language}
        onChange={(language) =>
          onChange({ ...value, language: language as typeof value.language })
        }
        data={[
          { value: 'javascript', label: 'JavaScript' },
          { value: 'python', label: 'Python' },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />
      <TextInput
        label="Function"
        description="Its name and parameters, such as add(a, b)."
        styles={monospace}
        value={value.functionSignature}
        onChange={(e) =>
          onChange({ ...value, functionSignature: e.currentTarget.value })
        }
      />
      <Textarea
        label="Instructions"
        autosize
        value={value.description}
        onChange={(e) =>
          onChange({ ...value, description: e.currentTarget.value })
        }
      />
      <Text size="sm" fw={500}>
        Tests
      </Text>
      {tests.map((test, index) => (
        <Group key={index} gap="xs" align="flex-start">
          <TextInput
            label={`Test ${index + 1}: arguments`}
            placeholder="[1, 2]"
            styles={monospace}
            value={test.inputText ?? JSON.stringify(test.input)}
            error={testInputError(test)}
            onChange={(e) =>
              setTests(
                replaceAt(
                  tests,
                  index,
                  setTestInput(test, e.currentTarget.value),
                ),
              )
            }
            style={{ flex: '1 1 160px' }}
          />
          <TextInput
            label="Expected result"
            placeholder="3"
            styles={monospace}
            value={test.expectedText ?? JSON.stringify(test.expectedOutput)}
            error={testExpectedError(test)}
            onChange={(e) =>
              setTests(
                replaceAt(
                  tests,
                  index,
                  setTestExpected(test, e.currentTarget.value),
                ),
              )
            }
            style={{ flex: '1 1 120px' }}
          />
          <Group mt={25}>
            <RowActions
              name={`test ${index + 1}`}
              index={index}
              count={tests.length}
              onRemove={
                tests.length > 1
                  ? () => setTests(removeAt(tests, index))
                  : undefined
              }
            />
          </Group>
        </Group>
      ))}
      <Button
        variant="light"
        size="xs"
        leftSection={<PlusIcon size={14} />}
        onClick={() =>
          setTests([...tests, { input: [], expectedOutput: null }])
        }
        style={{ alignSelf: 'flex-start' }}
      >
        Add test
      </Button>
    </Stack>
  )
}

export default function PageEditor({
  value,
  onChange,
}: EditorProps<LessonPage>) {
  switch (value.kind) {
    case 'written':
      return (
        <WrittenEditor
          value={value.written}
          onChange={(written) => onChange({ ...value, written })}
        />
      )
    case 'interactive':
      return (
        <ActivitiesEditor
          value={value.practice}
          onChange={(practice) => onChange({ ...value, practice })}
        />
      )
    case 'code':
      return (
        <CodeEditorFields
          value={value.practice}
          onChange={(practice) => onChange({ ...value, practice })}
        />
      )
  }
}
