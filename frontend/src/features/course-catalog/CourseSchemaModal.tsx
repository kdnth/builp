import { Code, Modal, ScrollArea, Stack, Text } from '@mantine/core'
import { courseJsonSchema } from '../../schemas/course'

interface CourseSchemaModalProps {
  opened: boolean
  onClose: () => void
}

export default function CourseSchemaModal({
  opened,
  onClose,
}: CourseSchemaModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="What goes in a course file"
      size="lg"
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          This is for people writing a course file by hand. It's the JSON schema
          we check uploads against.
        </Text>
        <ScrollArea.Autosize mah={500}>
          <Code block>{JSON.stringify(courseJsonSchema, null, 2)}</Code>
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  )
}
