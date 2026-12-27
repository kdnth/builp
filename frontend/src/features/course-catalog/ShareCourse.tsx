import { useState } from 'react'
import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { ShareNetworkIcon } from '@phosphor-icons/react'
import {
  ApiError,
  setCourseVisibility,
  type CourseVisibility,
} from '../../lib/api'
import {
  emailLink,
  shareContent,
  textMessageLink,
  type ShareContent,
  type SharedCourse,
} from '../../helpers/shareCourse'

/** Phones and tablets have a share menu that already lists the person's apps.
 * On computers it's missing or sparse, so they get our own dialog. */
function hasShareMenu(): boolean {
  return (
    typeof navigator.share === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  )
}

export default function ShareCourse({
  course,
  onPublished,
}: {
  course: SharedCourse & { visibility: CourseVisibility }
  onPublished: () => void
}) {
  const [opened, setOpened] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const content = shareContent(course, window.location.origin)

  async function handleShare() {
    if (!hasShareMenu()) {
      setOpened(true)
      return
    }
    try {
      await navigator.share({
        title: content.title,
        text: content.message,
        url: content.url,
      })
    } catch (err) {
      // AbortError means they closed the menu.
      if (err instanceof DOMException && err.name === 'AbortError') return
      setOpened(true)
    }
  }

  return (
    <>
      <Button
        size="lg"
        variant="outline"
        color="gray.3"
        leftSection={<ShareNetworkIcon size={20} weight="bold" />}
        onClick={() =>
          course.visibility === 'private'
            ? setPublishing(true)
            : void handleShare()
        }
      >
        Share
      </Button>
      {publishing && (
        <PublishModal
          courseId={course.id}
          onClose={() => setPublishing(false)}
          onPublished={() => {
            setPublishing(false)
            onPublished()
            void handleShare()
          }}
        />
      )}
      {opened && (
        <ShareModal content={content} onClose={() => setOpened(false)} />
      )}
    </>
  )
}

/** A link to a private course opens for nobody else, so ask before sending
 * one. */
function PublishModal({
  courseId,
  onClose,
  onPublished,
}: {
  courseId: string
  onClose: () => void
  onPublished: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function publish() {
    setSaving(true)
    setError(null)
    try {
      await setCourseVisibility(courseId, 'public')
      onPublished()
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "That didn't save. Try again.",
      )
      setSaving(false)
    }
  }

  return (
    <Modal opened onClose={onClose} title="This course is private" centered>
      <Stack gap="md">
        <Text size="sm">
          The link won't work for anyone else until you make it public. Then it
          shows up in Explore, and anyone can read it.
        </Text>
        {error && (
          <Text c="red.3" role="alert">
            {error}
          </Text>
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="outline" color="gray.3" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={saving} onClick={() => void publish()}>
            Make public and share
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

/** Mount it when it opens, so it always starts from the prewritten message. */
function ShareModal({
  content,
  onClose,
}: {
  content: ShareContent
  onClose: () => void
}) {
  const [message, setMessage] = useState(`${content.message}\n${content.url}`)
  const clipboard = useClipboard({ timeout: 2000 })

  return (
    <Modal opened onClose={onClose} title="Share this course" centered>
      <Stack gap="md">
        <Textarea
          label="Your message"
          description="Change it however you like."
          autosize
          minRows={3}
          maxRows={8}
          value={message}
          onChange={(event) => setMessage(event.currentTarget.value)}
        />
        <Group gap="sm">
          <Button onClick={() => clipboard.copy(message)}>
            {clipboard.copied ? 'Copied' : 'Copy message'}
          </Button>
          <Button
            component="a"
            href={emailLink(content.title, message)}
            variant="outline"
            color="gray.3"
          >
            Email
          </Button>
          <Button
            component="a"
            href={textMessageLink(message)}
            variant="outline"
            color="gray.3"
          >
            Text message
          </Button>
        </Group>
        {clipboard.error && (
          <Text c="red.3" role="alert">
            We couldn't copy that. Select the message and copy it yourself.
          </Text>
        )}
      </Stack>
    </Modal>
  )
}
