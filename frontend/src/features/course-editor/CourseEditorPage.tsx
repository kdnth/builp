import {
  Alert,
  Anchor,
  Button,
  Center,
  Container,
  Group,
  List,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  ClockCounterClockwiseIcon,
  PencilSimpleIcon,
  PlusIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useCourse } from '../../hooks/useCourse'
import { ApiError, updateCourse, type CourseDetail } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import type { Course, CourseType } from '../../types/course'
import type { Lesson } from '../../types/lesson'
import type { Unit } from '../../types/unit'
import LoadError from '../layout/LoadError'
import { RowActions } from './fields'
import LessonEditor from './LessonEditor'
import {
  clearStoredDraft,
  findProblems,
  moveItem,
  newLesson,
  newUnit,
  readStoredDraft,
  removeAt,
  replaceAt,
  storeDraft,
  toCourse,
  toDraft,
  type DraftProblem,
} from './model'

export default function CourseEditorPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const { course, loading, notFound, error, refetch } = useCourse(courseId)
  const session = useAuthSession()

  if (notFound) return <Navigate to="/" replace />
  if (error) return <LoadError message={error} onRetry={refetch} />
  if (loading || !course || session.isPending) {
    return (
      <Center py={80}>
        <Loader />
      </Center>
    )
  }
  if (session.data?.user.id !== course.owner_user_id) {
    return <Navigate to={`/courses/${course.id}`} replace />
  }
  return <CourseEditor key={course.id} course={course} />
}

function CourseEditor({ course }: { course: CourseDetail }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [saved, setSaved] = useState<Course>(() => toDraft(course))
  const [draft, setDraft] = useState<Course>(saved)
  const [unsavedFromEarlier, setUnsavedFromEarlier] = useState(() => {
    const stored = readStoredDraft(course.id)
    return stored && JSON.stringify(stored) !== JSON.stringify(saved)
      ? stored
      : null
  })
  const [problems, setProblems] = useState<DraftProblem[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Changes when the whole draft is swapped, so fields that keep their own
  // text start over from the new values.
  const [version, setVersion] = useState(0)

  const dirty = draft !== saved

  useEffect(() => {
    if (!dirty) return
    storeDraft(draft)
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, draft])

  const lessonId = searchParams.get('lesson')
  const unitIndex = draft.units.findIndex((unit) =>
    unit.lessons.some((lesson) => lesson.id === lessonId),
  )
  const openUnit = draft.units[unitIndex] as Unit | undefined
  const openLesson = openUnit?.lessons.find((lesson) => lesson.id === lessonId)

  function change(next: Course) {
    setDraft(next)
    setProblems([])
    setSaveError(null)
    // The first new edit is the choice not to restore the older ones.
    setUnsavedFromEarlier(null)
  }

  function swapDraft(next: Course) {
    change(next)
    setVersion((current) => current + 1)
  }

  function showLesson(id: string | null) {
    setSearchParams(id ? { lesson: id } : {})
    window.scrollTo({ top: 0 })
  }

  function setUnit(index: number, unit: Unit) {
    change({ ...draft, units: replaceAt(draft.units, index, unit) })
  }

  function setLesson(next: Lesson) {
    if (!openUnit) return
    setUnit(unitIndex, {
      ...openUnit,
      lessons: openUnit.lessons.map((lesson) =>
        lesson.id === next.id ? next : lesson,
      ),
    })
  }

  function discard() {
    if (!window.confirm('Undo everything since your last save?')) return
    clearStoredDraft(course.id)
    swapDraft(saved)
  }

  async function save() {
    const found = findProblems(draft)
    setProblems(found)
    setSaveError(null)
    if (found.length > 0) {
      window.scrollTo({ top: 0 })
      return
    }
    setSaving(true)
    try {
      const updated = await updateCourse(course.id, toCourse(draft))
      clearStoredDraft(course.id)
      const next = toDraft(updated)
      setSaved(next)
      // Keep anything typed while the save was on its way.
      setDraft((current) => (current === draft ? next : current))
      notifications.show({
        color: 'green',
        message: 'Saved. Your changes are live.',
      })
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "We couldn't save your changes. Check your connection and try again.",
      )
      window.scrollTo({ top: 0 })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Container size="md" py={{ base: 'md', sm: 'xl' }}>
      <Stack gap="lg">
        <Stack gap={4}>
          {openLesson ? (
            <Anchor
              component="button"
              type="button"
              size="sm"
              ta="left"
              onClick={() => showLesson(null)}
            >
              ← All lessons
            </Anchor>
          ) : (
            <Anchor component={Link} to={`/courses/${course.id}`} size="sm">
              ← View course
            </Anchor>
          )}
          <Title order={1}>{openLesson ? 'Edit lesson' : 'Edit course'}</Title>
        </Stack>

        {unsavedFromEarlier && (
          <Alert
            color="yellow"
            radius="md"
            icon={<ClockCounterClockwiseIcon />}
            title="You left some changes unsaved last time"
          >
            <Group gap="xs">
              <Button size="xs" onClick={() => swapDraft(unsavedFromEarlier)}>
                Bring them back
              </Button>
              <Button
                size="xs"
                variant="default"
                onClick={() => {
                  clearStoredDraft(course.id)
                  setUnsavedFromEarlier(null)
                }}
              >
                Throw them away
              </Button>
            </Group>
          </Alert>
        )}

        {(problems.length > 0 || saveError) && (
          <Alert
            color="red"
            radius="md"
            icon={<WarningCircleIcon weight="fill" />}
            title={saveError ? "That didn't save" : 'A few things to fix first'}
          >
            {saveError ?? (
              <List size="sm" spacing={4}>
                {problems.map((problem, index) => (
                  <List.Item key={index}>
                    {problem.lessonId && problem.lessonId !== lessonId ? (
                      <Anchor
                        component="button"
                        type="button"
                        size="sm"
                        ta="left"
                        onClick={() => showLesson(problem.lessonId)}
                      >
                        {problem.message}
                      </Anchor>
                    ) : (
                      problem.message
                    )}
                  </List.Item>
                ))}
              </List>
            )}
          </Alert>
        )}

        {openLesson ? (
          <LessonEditor
            key={`${openLesson.id}-${version}`}
            value={openLesson}
            onChange={setLesson}
          />
        ) : (
          <Outline
            draft={draft}
            onChange={change}
            onUnitChange={setUnit}
            onOpenLesson={showLesson}
          />
        )}

        <Paper
          withBorder
          radius="md"
          p="sm"
          shadow="md"
          pos="sticky"
          bottom={8}
          style={{ zIndex: 10 }}
        >
          <Group justify="space-between" gap="xs">
            <Text size="sm" c="dimmed">
              {dirty ? 'Not saved yet' : 'All saved'}
            </Text>
            <Group gap="xs">
              <Button
                variant="default"
                size="sm"
                disabled={!dirty || saving}
                onClick={discard}
              >
                Discard
              </Button>
              <Button
                size="sm"
                disabled={!dirty}
                loading={saving}
                onClick={() => void save()}
              >
                Save
              </Button>
            </Group>
          </Group>
        </Paper>
      </Stack>
    </Container>
  )
}

interface OutlineProps {
  draft: Course
  onChange: (next: Course) => void
  onUnitChange: (index: number, unit: Unit) => void
  onOpenLesson: (lessonId: string) => void
}

function Outline({
  draft,
  onChange,
  onUnitChange,
  onOpenLesson,
}: OutlineProps) {
  const { units } = draft
  return (
    <Stack gap="lg">
      <TextInput
        label="Course title"
        value={draft.title}
        onChange={(e) => onChange({ ...draft, title: e.currentTarget.value })}
      />
      <SegmentedControl
        aria-label="Course type"
        value={draft.courseType}
        onChange={(value) =>
          onChange({ ...draft, courseType: value as CourseType })
        }
        data={[
          { value: 'programming', label: 'Programming' },
          { value: 'general', label: 'Other subject' },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />

      {units.map((unit, unitIndex) => (
        <Paper
          key={unit.id}
          withBorder
          radius="md"
          p={{ base: 'sm', sm: 'md' }}
        >
          <Stack gap="xs">
            <Group gap="xs" align="flex-end" wrap="nowrap">
              <TextInput
                label={`Unit ${unitIndex + 1}`}
                value={unit.title}
                onChange={(e) =>
                  onUnitChange(unitIndex, {
                    ...unit,
                    title: e.currentTarget.value,
                  })
                }
                style={{ flex: 1 }}
              />
              <RowActions
                name={`unit ${unitIndex + 1}`}
                index={unitIndex}
                count={units.length}
                onMove={(by) =>
                  onChange({ ...draft, units: moveItem(units, unitIndex, by) })
                }
                onRemove={
                  units.length > 1
                    ? () => {
                        if (
                          window.confirm(
                            `Delete "${unit.title}" and its lessons?`,
                          )
                        ) {
                          onChange({
                            ...draft,
                            units: removeAt(units, unitIndex),
                          })
                        }
                      }
                    : undefined
                }
              />
            </Group>
            {unit.lessons.map((lesson, lessonIndex) => (
              <Group key={lesson.id} gap="xs" wrap="nowrap">
                <Button
                  variant="subtle"
                  justify="flex-start"
                  leftSection={<PencilSimpleIcon size={14} />}
                  onClick={() => onOpenLesson(lesson.id)}
                  h="auto"
                  mih={36}
                  py={6}
                  px="xs"
                  styles={{
                    label: {
                      whiteSpace: 'normal',
                      textAlign: 'left',
                      lineHeight: 1.35,
                    },
                  }}
                  style={{ flex: 1, minWidth: 0 }}
                >
                  {lesson.title || 'Untitled lesson'}
                </Button>
                <RowActions
                  name={`lesson ${lesson.title}`}
                  index={lessonIndex}
                  count={unit.lessons.length}
                  onMove={(by) =>
                    onUnitChange(unitIndex, {
                      ...unit,
                      lessons: moveItem(unit.lessons, lessonIndex, by),
                    })
                  }
                  onRemove={
                    unit.lessons.length > 1
                      ? () => {
                          if (window.confirm(`Delete "${lesson.title}"?`)) {
                            onUnitChange(unitIndex, {
                              ...unit,
                              lessons: removeAt(unit.lessons, lessonIndex),
                            })
                          }
                        }
                      : undefined
                  }
                />
              </Group>
            ))}
            <Button
              variant="light"
              size="xs"
              leftSection={<PlusIcon size={14} />}
              style={{ alignSelf: 'flex-start' }}
              onClick={() => {
                const lesson = newLesson()
                onUnitChange(unitIndex, {
                  ...unit,
                  lessons: [...unit.lessons, lesson],
                })
                onOpenLesson(lesson.id)
              }}
            >
              Add lesson
            </Button>
          </Stack>
        </Paper>
      ))}
      <Button
        variant="light"
        leftSection={<PlusIcon size={16} />}
        style={{ alignSelf: 'flex-start' }}
        onClick={() => onChange({ ...draft, units: [...units, newUnit()] })}
      >
        Add unit
      </Button>
    </Stack>
  )
}
