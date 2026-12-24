import {
  Button,
  Container,
  Divider,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import ReportForm from '../help/ReportForm'
import { currentPlace } from '../help/reportPlace'

const goHome = () => window.location.assign('/')

/** Must work with the rest of the app broken, so it uses no router and loads
 * pages afresh. */
export default function CrashPage({ detail }: { detail: string }) {
  return (
    // The header's Report button reads the error from here too.
    <Container size="xs" py="xl" data-report-error={detail}>
      <Paper withBorder radius="md" p="lg">
        <Stack gap="md">
          <Title order={1}>Well, that broke</Title>
          <Text size="sm">
            Sorry about that. Reloading usually fixes it, and any lessons you
            finished are saved.
          </Text>
          <Group gap="sm">
            <Button onClick={() => window.location.reload()}>Reload</Button>
            <Button variant="default" onClick={goHome}>
              Go to the home page
            </Button>
          </Group>
          <Divider />
          <Text fw={600}>Help us fix it</Text>
          <ReportForm
            {...currentPlace(window.location.pathname)}
            errorDetail={detail}
            doneLabel="Go to the home page"
            onDone={goHome}
          />
        </Stack>
      </Paper>
    </Container>
  )
}
