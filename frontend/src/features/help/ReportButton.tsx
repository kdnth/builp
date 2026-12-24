import { ActionIcon, Modal } from '@mantine/core'
import { BugIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import ReportForm from './ReportForm'
import { currentPlace, type Place } from './reportPlace'

/** Opens the report form over the current page, so nothing on it is lost. */
export default function ReportButton() {
  const { pathname } = useLocation()
  // Read when the form opens: the page underneath may move on.
  const [place, setPlace] = useState<Place | null>(null)
  const [opened, setOpened] = useState(false)

  return (
    <>
      <ActionIcon
        variant="transparent"
        c="inherit"
        size={44}
        aria-label="Report a problem"
        title="Report a problem"
        onClick={() => {
          setPlace(currentPlace(pathname))
          setOpened(true)
        }}
      >
        <BugIcon size={25} />
      </ActionIcon>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="Something not right?"
        // A stray tap should not throw away what they wrote.
        closeOnClickOutside={false}
      >
        <ReportForm
          {...place}
          doneLabel="Close"
          onDone={() => setOpened(false)}
        />
      </Modal>
    </>
  )
}
