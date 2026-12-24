import { useState } from 'react'
import { Button, Group, Modal, Stack, TextInput } from '@mantine/core'
import { ApiError, renameAuthor, type CourseAuthor } from '../../lib/api'

/** Mount it when it opens, so it always starts from the current name. */
export default function ChangeNameModal({
  name: current,
  onClose,
  onRenamed,
}: {
  name: string
  onClose: () => void
  onRenamed: (author: CourseAuthor) => void
}) {
  const [name, setName] = useState(current)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onRenamed(await renameAuthor(name))
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "That didn't save. Try again.",
      )
      setSaving(false)
    }
  }

  return (
    <Modal opened onClose={onClose} title="Your author name" centered>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <Stack gap="md">
          <TextInput
            label="Name"
            description="Everyone sees this on all the courses you make."
            maxLength={40}
            value={name}
            error={error}
            onChange={(event) => setName(event.currentTarget.value)}
            data-autofocus
          />
          <Group justify="flex-end" gap="sm">
            <Button variant="outline" color="gray.3" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={!name.trim()}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
