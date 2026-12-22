import { useEffect, useState } from 'react'
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Container,
  Group,
  List,
  Modal,
  SegmentedControl,
  Pagination,
  Progress,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core'
import { Link } from 'react-router-dom'
import {
  BookmarkSimpleIcon,
  DownloadIcon,
  GraduationCapIcon,
  MagicWandIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  TrashIcon,
  UploadIcon,
  WarningCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import {
  ApiError,
  deleteCourse,
  getCourseFromApi,
  saveCourse,
  unsaveCourse,
  type CourseSummary,
} from '../../lib/api'
import { downloadCourseJson } from '../../lib/downloadCourseJson'
import { useCourses } from '../../hooks/useCourses'
import { useCourseProgress } from '../../hooks/useCourseProgress'
import { useAuthSession } from '../../lib/auth'
import { hasCompletedTour, useTour, type TourStep } from '../tour/TourContext'
import LoadError from '../layout/LoadError'
import UnsaveCourseModal from './UnsaveCourseModal'
import type { CourseType } from '../../types/course'

type DeleteStep = 'closed' | 'confirm' | 'download-prompt'

function CourseCard({
  course,
  currentUserId,
  showSaveButton,
  onTagClick,
  onDeleted,
  onSavedChange,
}: {
  course: CourseSummary
  currentUserId: string | undefined
  showSaveButton: boolean
  onTagClick: (tag: string) => void
  onDeleted: () => void
  onSavedChange?: () => void
}) {
  const isOwner = course.owner_user_id === currentUserId
  const { completedLessonIds, resetProgress } = useCourseProgress(course.id)
  const total = course.lesson_count
  const completed = Math.min(completedLessonIds.size, total)
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
  const [issues, setIssues] = useState<string[] | null>(null)
  const [deleteStep, setDeleteStep] = useState<DeleteStep>('closed')
  const [working, setWorking] = useState(false)
  const [saved, setSaved] = useState(course.saved)
  const [saveWorking, setSaveWorking] = useState(false)
  const [unsaveConfirmOpen, setUnsaveConfirmOpen] = useState(false)

  useEffect(() => {
    setSaved(course.saved)
  }, [course.saved])

  async function handleToggleSave() {
    setSaveWorking(true)
    try {
      if (saved) {
        await unsaveCourse(course.id)
        setSaved(false)
        setUnsaveConfirmOpen(false)
        resetProgress()
      } else {
        await saveCourse(course.id)
        setSaved(true)
      }
      onSavedChange?.()
    } catch (err) {
      setUnsaveConfirmOpen(false)
      setIssues([
        err instanceof ApiError ? err.message : "That didn't save. Try again.",
      ])
    } finally {
      setSaveWorking(false)
    }
  }

  async function handleDelete(options: { download: boolean }) {
    setIssues(null)
    setWorking(true)
    try {
      if (options.download) {
        const fullCourse = await getCourseFromApi(course.id)
        downloadCourseJson(fullCourse)
      }
      await deleteCourse(course.id)
      setDeleteStep('closed')
      onDeleted()
    } catch (err) {
      setIssues([
        err instanceof ApiError
          ? err.message
          : "We couldn't delete this course. Try again.",
      ])
    } finally {
      setWorking(false)
    }
  }

  return (
    <Card withBorder radius="md" p="lg">
      <Stack gap="sm">
        <Anchor
          component={Link}
          to={`/courses/${course.id}`}
          underline="never"
          c="inherit"
        >
          <Group gap="xs" wrap="nowrap" align="flex-start">
            <GraduationCapIcon
              size={20}
              style={{ flexShrink: 0, marginTop: 4 }}
            />
            <Title order={4}>{course.title}</Title>
          </Group>
        </Anchor>
        <Text c="dimmed" size="sm">
          {course.unit_count} unit{course.unit_count === 1 ? '' : 's'} · {total}{' '}
          lesson{total === 1 ? '' : 's'}
        </Text>
        {course.tags.length > 0 && (
          <Group gap={4}>
            {course.tags.map((tag) => (
              <Badge
                key={tag}
                variant="light"
                color="gray"
                style={{ cursor: 'pointer' }}
                onClick={() => onTagClick(tag)}
              >
                {tag}
              </Badge>
            ))}
          </Group>
        )}
        <Stack gap={4}>
          <Progress value={percent} radius="xl" />
          <Text size="xs" c="dimmed">
            {completed}/{total} lessons complete
          </Text>
        </Stack>
        {(showSaveButton || isOwner) && (
          <Group justify="end" gap="xs">
            {showSaveButton && isOwner && (
              <Tooltip label="You made this one">
                <ActionIcon variant="transparent" color="gray" disabled>
                  <BookmarkSimpleIcon size={20} weight="fill" />
                </ActionIcon>
              </Tooltip>
            )}
            {showSaveButton && !isOwner && (
              <ActionIcon
                variant="transparent"
                color="gray"
                aria-label={
                  saved ? 'Remove from My Courses' : 'Save to My Courses'
                }
                onClick={() =>
                  saved ? setUnsaveConfirmOpen(true) : void handleToggleSave()
                }
                disabled={saveWorking}
              >
                <BookmarkSimpleIcon
                  size={20}
                  weight={saved ? 'fill' : 'regular'}
                />
              </ActionIcon>
            )}
            {isOwner && (
              <ActionIcon
                variant="transparent"
                aria-label="Delete course"
                onClick={() => setDeleteStep('confirm')}
                color="gray"
              >
                <TrashIcon size={20} />
              </ActionIcon>
            )}
          </Group>
        )}
        {issues && (
          <Alert
            color="red"
            icon={<WarningCircleIcon weight="fill" />}
            radius="md"
          >
            <List size="sm" spacing={4}>
              {issues.map((issue, idx) => (
                <List.Item key={idx}>{issue}</List.Item>
              ))}
            </List>
          </Alert>
        )}
      </Stack>

      <UnsaveCourseModal
        opened={unsaveConfirmOpen}
        courseTitle={course.title}
        working={saveWorking}
        onCancel={() => setUnsaveConfirmOpen(false)}
        onConfirm={() => void handleToggleSave()}
      />

      <Modal
        opened={deleteStep === 'confirm'}
        onClose={() => setDeleteStep('closed')}
        title="Delete this course?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            "{course.title}" will be gone for everyone, including anyone who
            saved it.
          </Text>
          <Group justify="end">
            <Button variant="default" onClick={() => setDeleteStep('closed')}>
              Cancel
            </Button>
            <Button
              color="red"
              onClick={() => setDeleteStep('download-prompt')}
            >
              Continue
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={deleteStep === 'download-prompt'}
        onClose={() => setDeleteStep('closed')}
        title="Want to keep a copy?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            Once it's deleted, we can't get it back. You can download it first
            and upload it again later.
          </Text>
          <Group justify="end">
            <Button
              variant="default"
              disabled={working}
              onClick={() => setDeleteStep('closed')}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              loading={working}
              onClick={() => handleDelete({ download: false })}
            >
              Just delete it
            </Button>
            <Button
              color="red"
              leftSection={<DownloadIcon size={16} />}
              loading={working}
              onClick={() => handleDelete({ download: true })}
            >
              Download and delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Card>
  )
}

function CourseCardSkeleton() {
  return (
    <Card withBorder radius="md" p="lg">
      <Stack gap="sm">
        <Group gap="xs">
          <Skeleton height={20} width={20} circle />
          <Skeleton height={20} width="60%" />
        </Group>
        <Skeleton height={14} width="40%" />
        <Skeleton height={8} radius="xl" />
        <Skeleton height={12} width="30%" />
      </Stack>
    </Card>
  )
}

const COURSE_LIST_TOUR_ID = 'course-list'

const courseListTourSteps: TourStep[] = [
  {
    target: '[data-tour="course-grid"]',
    title: 'Your courses live here',
    content: 'Everything you make or save shows up on this page.',
  },
  {
    target: '[data-tour="course-detail"]',
    title: 'Open a course',
    content: "Tap one to see its lessons and how far you've gotten.",
  },
  {
    target: '[data-tour="search-course-list"]',
    title: 'Find a course',
    content: 'Search by title, or tap a tag to see everything like it.',
  },
  {
    target: '[data-tour="course-upload"]',
    title: 'Bring your own',
    content: 'Already have a course file? Add it here.',
  },
  {
    target: '[data-tour="course-generate"]',
    title: 'Make a new one',
    content:
      "Tell us what you want to learn and we'll write the course. You get a free one every day.",
  },
]

const PAGE_SIZE = 24
const MORE_COURSES_SHOWN = 6

/** Everyone else's courses, on the home page. Without this, a new account
 * opens to an empty page and has to find Explore in the menu. */
function MoreCourses({
  q,
  tag,
  courseType,
  currentUserId,
  onTagClick,
  onSaved,
}: {
  q: string
  tag: string | undefined
  courseType: CourseType | undefined
  currentUserId: string | undefined
  onTagClick: (tag: string) => void
  onSaved: () => void
}) {
  const { courses, refetch } = useCourses({
    q,
    tag,
    courseType,
    limit: PAGE_SIZE,
  })
  // `saved` covers the ones they made as well.
  const others = courses
    .filter((course) => !course.saved)
    .slice(0, MORE_COURSES_SHOWN)

  if (others.length === 0) return null

  return (
    <Stack gap="md" mt="md">
      <Group justify="space-between" align="baseline">
        <Title order={2}>More courses</Title>
        <Anchor component={Link} to="/explore">
          See all
        </Anchor>
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>
        {others.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            currentUserId={currentUserId}
            showSaveButton
            onTagClick={onTagClick}
            onDeleted={refetch}
            onSavedChange={() => {
              void refetch()
              onSaved()
            }}
          />
        ))}
      </SimpleGrid>
    </Stack>
  )
}

export function CourseCatalog({ scope }: { scope: 'mine' | 'explore' }) {
  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [courseType, setCourseType] = useState<CourseType | 'all'>('all')
  const [page, setPage] = useState(1)
  const session = useAuthSession()
  const userId = session.data?.user.id
  const { courses, total, loading, error, refetch } = useCourses({
    q,
    tag: tag ?? undefined,
    courseType: courseType === 'all' ? undefined : courseType,
    forUserId: scope === 'mine' ? userId : undefined,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  })
  const { start } = useTour()
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    if (
      scope === 'mine' &&
      !loading &&
      !hasCompletedTour(COURSE_LIST_TOUR_ID)
    ) {
      start(COURSE_LIST_TOUR_ID, courseListTourSteps)
    }
  }, [scope, loading, start])

  useEffect(() => {
    const timeout = setTimeout(() => setQ(searchInput), 300)
    return () => clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    setPage(1)
  }, [q, tag, courseType, scope])

  return (
    <Container size="lg" py="xl">
      <Stack gap="lg">
        <Group justify="space-between" align="center">
          <Title order={1}>{scope === 'mine' ? 'My Courses' : 'Explore'}</Title>
          <Group gap="sm">
            {scope === 'mine' && (
              <>
                <Button
                  data-tour="course-generate"
                  component={Link}
                  to="/courses/generate"
                  leftSection={<MagicWandIcon size={16} />}
                >
                  Make a course
                </Button>
                <Button
                  data-tour="course-upload"
                  component={Link}
                  to="/courses/new"
                  variant="default"
                  leftSection={<UploadIcon size={16} />}
                >
                  Upload
                </Button>
                <ActionIcon
                  variant="light"
                  radius="xl"
                  size="lg"
                  onClick={() =>
                    start(COURSE_LIST_TOUR_ID, courseListTourSteps)
                  }
                >
                  <QuestionIcon size={20} />
                </ActionIcon>
              </>
            )}
          </Group>
        </Group>

        <Group gap="sm">
          <TextInput
            data-tour="search-course-list"
            placeholder="Search courses"
            value={searchInput}
            onChange={(e) => setSearchInput(e.currentTarget.value)}
            leftSection={<MagnifyingGlassIcon size={16} />}
            style={{ flex: '1 1 240px' }}
          />
          <SegmentedControl
            value={courseType}
            onChange={(value) => setCourseType(value as CourseType | 'all')}
            aria-label="Filter by course type"
            data={[
              { label: 'All', value: 'all' },
              { label: 'Programming', value: 'programming' },
              { label: 'Other subjects', value: 'general' },
            ]}
          />
          {tag && (
            <Badge
              size="lg"
              variant="filled"
              rightSection={
                <XIcon
                  size={12}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setTag(null)}
                />
              }
            >
              {tag}
            </Badge>
          )}
        </Group>

        <div data-tour="course-grid">
          {loading && courses.length === 0 && (
            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>
              {Array.from({ length: 6 }, (_, idx) => (
                <CourseCardSkeleton key={idx} />
              ))}
            </SimpleGrid>
          )}

          {!loading && error && (
            <LoadError message={error} onRetry={() => void refetch()} />
          )}

          {!loading && !error && courses.length === 0 && (
            <Text c="dimmed" size="sm">
              {q || tag || courseType !== 'all'
                ? 'Nothing matches that. Try a different search.'
                : scope === 'mine'
                  ? "You haven't made or saved any courses yet. Make your first one, or save one you like."
                  : 'No courses here yet.'}
            </Text>
          )}

          {!error && courses.length > 0 && (
            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>
              {courses.map((course) => (
                <CourseCard
                  data-tour="course-detail"
                  key={course.id}
                  course={course}
                  currentUserId={userId}
                  showSaveButton={scope === 'explore'}
                  onTagClick={setTag}
                  onDeleted={refetch}
                />
              ))}
            </SimpleGrid>
          )}
        </div>

        {!loading && pageCount > 1 && (
          <Group justify="center">
            <Pagination value={page} onChange={setPage} total={pageCount} />
          </Group>
        )}

        {scope === 'mine' && userId && (
          <MoreCourses
            q={q}
            tag={tag ?? undefined}
            courseType={courseType === 'all' ? undefined : courseType}
            currentUserId={userId}
            onTagClick={setTag}
            onSaved={() => void refetch()}
          />
        )}
      </Stack>
    </Container>
  )
}

export default function CourseListPage() {
  return <CourseCatalog scope="mine" />
}
