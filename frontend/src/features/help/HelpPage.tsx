import { Anchor, Container, Stack, Text, Title } from '@mantine/core'
import { useLocation, useNavigate } from 'react-router-dom'
import { CONTACT_EMAIL, type HelpLinkState } from '../../lib/contact'
import ReportForm from './ReportForm'

export default function HelpPage() {
  const navigate = useNavigate()
  const linkState = useLocation().state as HelpLinkState | null
  // Tapping Help while on this page is not where the trouble was.
  const state = linkState?.from === '/help' ? null : linkState

  return (
    <Container size="xs" pt="sm" pb={80} px={24}>
      <Stack gap="md">
        <Stack gap={4}>
          <Title order={1}>How can we help?</Title>
          {CONTACT_EMAIL && (
            <Text className="soft">
              Tell us here, or email{' '}
              <Anchor href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Anchor>.
            </Text>
          )}
        </Stack>
        <ReportForm
          page={state?.from}
          jobId={state?.jobId}
          doneLabel="Back to builp"
          onDone={() => navigate(state?.from ?? '/')}
        />
      </Stack>
    </Container>
  )
}
