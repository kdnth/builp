import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Alert,
  Anchor,
  Button,
  Container,
  FileInput,
  Group,
  List,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import {
  BracketsCurlyIcon,
  UploadIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { courseSchema } from '../../schemas/course'
import { ApiError, createCourseOnApi } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import { explainIssues } from '../course-editor/model'
import CourseSchemaModal from './CourseSchemaModal'

const MAX_ISSUES = 8

export default function UploadCoursePage() {
  const navigate = useNavigate()
  const session = useAuthSession()
  const [fileName, setFileName] = useState<string | null>(null)
  const [issues, setIssues] = useState<string[] | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [schemaOpened, { open: openSchema, close: closeSchema }] =
    useDisclosure(false)

  async function handleFile(file: File | null) {
    setIssues(null)
    setUploadError(null)
    setFileName(file?.name ?? null)
    if (!file) return

    let text: string
    try {
      text = await file.text()
    } catch {
      setIssues(["We couldn't open that file. Try choosing it again."])
      return
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch (err) {
      console.error('Course file is not valid JSON:', err)
      setIssues([
        "This doesn't look like a course file. Use one you downloaded from builp, or check the file for a typo.",
      ])
      return
    }

    const result = courseSchema.safeParse(parsed)
    if (!result.success) {
      console.error('Course file failed validation:', result.error.issues)
      const problems = explainIssues(parsed, result.error.issues)
      setIssues([
        ...problems.slice(0, MAX_ISSUES),
        ...(problems.length > MAX_ISSUES
          ? [`And ${problems.length - MAX_ISSUES} more.`]
          : []),
      ])
      return
    }

    try {
      const created = await createCourseOnApi(result.data)
      navigate(`/courses/${created.id}`)
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.message
          : "We couldn't upload this course. Try again.",
      )
    }
  }

  if (!session.isPending && !session.data) {
    return (
      <Container size="xs" py="xl">
        <Paper withBorder radius="md" p="lg">
          <Stack gap="md">
            <Title order={2}>Upload a course</Title>
            <Text c="dimmed" size="sm">
              Sign in to add your own course. Anyone on builp will be able to
              take it.
            </Text>
            <Button component={Link} to="/sign-in">
              Sign in
            </Button>
          </Stack>
        </Paper>
      </Container>
    )
  }

  return (
    <Container size="sm" py="xl">
      <Stack gap="lg">
        <Stack gap={4}>
          <Anchor component={Link} to="/" size="sm">
            ← My courses
          </Anchor>
          <Title order={1}>Upload a course</Title>
          <Text c="dimmed" size="sm">
            Add a course file you've saved or written. Anyone on builp will be
            able to take it.
          </Text>
        </Stack>

        <Group justify="space-between" align="flex-end">
          <FileInput
            label="Course file"
            placeholder="Choose a file"
            accept="application/json"
            leftSection={<UploadIcon size={16} />}
            onChange={handleFile}
            style={{ flex: 1 }}
          />
          <Button
            variant="default"
            leftSection={<BracketsCurlyIcon size={16} />}
            onClick={openSchema}
          >
            File format
          </Button>
        </Group>

        <CourseSchemaModal opened={schemaOpened} onClose={closeSchema} />

        {issues && (
          <Alert
            color="red"
            icon={<WarningCircleIcon weight="fill" />}
            radius="md"
            title={`${fileName ?? 'That file'} needs a few fixes`}
          >
            <List size="sm" spacing={4}>
              {issues.map((issue, idx) => (
                <List.Item key={idx}>{issue}</List.Item>
              ))}
            </List>
          </Alert>
        )}

        {uploadError && (
          <Alert
            color="red"
            icon={<WarningCircleIcon weight="fill" />}
            radius="md"
            title="That didn't upload"
          >
            <Text size="sm">{uploadError}</Text>
          </Alert>
        )}
      </Stack>
    </Container>
  )
}
