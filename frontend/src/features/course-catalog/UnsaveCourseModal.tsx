import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core'
import { WarningIcon } from '@phosphor-icons/react'

export default function UnsaveCourseModal({
  opened,
  courseTitle,
  working,
  onCancel,
  onConfirm,
}: {
  opened: boolean
  courseTitle: string
  working: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Modal
      opened={opened}
      onClose={onCancel}
      title="Remove from My Courses?"
      centered
    >
      <Stack gap="md">
        <Text size="sm">
          "{courseTitle}" will leave My Courses. You can save it again any time.
        </Text>
        <Alert
          color="red"
          variant="light"
          radius="md"
          icon={<WarningIcon size={20} weight="fill" />}
        >
          You'll lose your progress in it, and we can't bring that back.
        </Alert>
        <Group justify="end">
          <Button variant="default" disabled={working} onClick={onCancel}>
            Cancel
          </Button>
          <Button color="red" loading={working} onClick={onConfirm}>
            Remove it
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
