import { useState } from 'react'
import { Button, Group, Modal, Stack, Text } from '@mantine/core'
import { ApiError, deleteCourse, type CourseDetail } from '../../lib/api'
import { downloadCourseJson } from '../../lib/downloadCourseJson'

type Step = 'closed' | 'confirm' | 'keep-a-copy'

export default function DeleteCourse({
  course,
  onDeleted,
}: {
  course: CourseDetail
  onDeleted: () => void
}) {
  const [step, setStep] = useState<Step>('closed')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const close = () => setStep('closed')

  async function handleDelete({ download }: { download: boolean }) {
    setError(null)
    setWorking(true)
    try {
      if (download) downloadCourseJson(course)
      await deleteCourse(course.id)
      onDeleted()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We couldn't delete this course. Try again.",
      )
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        color="red.3"
        onClick={() => {
          setError(null)
          setStep('confirm')
        }}
      >
        Delete
      </Button>
      <Modal
        opened={step === 'confirm'}
        onClose={close}
        title="Delete this course?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            "{course.title}" will be gone for everyone, including anyone who
            saved it.
          </Text>
          <Group justify="end">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button color="red" onClick={() => setStep('keep-a-copy')}>
              Continue
            </Button>
          </Group>
        </Stack>
      </Modal>
      <Modal
        opened={step === 'keep-a-copy'}
        onClose={close}
        title="Want to keep a copy?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            Once it's deleted, we can't get it back. You can download it first
            and upload it again later.
          </Text>
          {error && (
            <Text size="sm" c="red.3" role="alert">
              {error}
            </Text>
          )}
          <Group justify="end">
            <Button variant="default" disabled={working} onClick={close}>
              Cancel
            </Button>
            <Button
              variant="default"
              loading={working}
              onClick={() => void handleDelete({ download: false })}
            >
              Just delete it
            </Button>
            <Button
              color="red"
              loading={working}
              onClick={() => void handleDelete({ download: true })}
            >
              Download and delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  )
}
