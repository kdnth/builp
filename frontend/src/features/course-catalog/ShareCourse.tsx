import { useState } from 'react'
import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { ShareNetworkIcon } from '@phosphor-icons/react'
import {
  emailLink,
  shareContent,
  textMessageLink,
  type ShareContent,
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
}: {
  course: { id: string; title: string }
}) {
  const [opened, setOpened] = useState(false)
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
        onClick={() => void handleShare()}
      >
        Share
      </Button>
      {opened && (
        <ShareModal content={content} onClose={() => setOpened(false)} />
      )}
    </>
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
