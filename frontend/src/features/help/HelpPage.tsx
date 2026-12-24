import { Anchor, Container, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CONTACT_EMAIL, type HelpLinkState } from '../../lib/contact'
import HelpChat from './HelpChat'
import ReportForm from './ReportForm'

export default function HelpPage() {
  const navigate = useNavigate()
  const linkState = useLocation().state as HelpLinkState | null
  // Tapping Help while on this page is not where the trouble was.
  const state = linkState?.from === '/help' ? null : linkState
  const [handedOver, setHandedOver] = useState<string | null>(null)
  const form = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (handedOver === null) return
    form.current?.scrollIntoView({ block: 'start' })
    form.current?.querySelector('textarea')?.focus({ preventScroll: true })
  }, [handedOver])

  return (
    <Container size="xs" pt="sm" pb={80} px={24}>
      <Stack gap={44}>
        <Stack gap="lg">
          <Title order={1}>How can we help?</Title>
          {/* Someone whose course failed came to tell us about it. */}
          {!state?.jobId && <HelpChat onAskPerson={setHandedOver} />}
        </Stack>
        <Stack gap="md" ref={form}>
          <Stack gap={4}>
            <Title order={2}>Send us a message</Title>
            <Text className="soft">
              A person reads every one.
              {CONTACT_EMAIL && (
                <>
                  {' '}
                  You can also email{' '}
                  <Anchor href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </Anchor>
                  .
                </>
              )}
            </Text>
          </Stack>
          <ReportForm
            key={handedOver}
            initialQuestion={handedOver ?? undefined}
            page={state?.from}
            jobId={state?.jobId}
            doneLabel="Back to builp"
            onDone={() => navigate(state?.from ?? '/')}
          />
        </Stack>
      </Stack>
    </Container>
  )
}
