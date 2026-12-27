import { Button, Container, Group, Stack, Text, Title } from '@mantine/core'
import { Link, useLocation } from 'react-router-dom'
import { useAuthSession } from '../../lib/auth'
import { saveReturnPath } from '../../lib/pendingTopic'

/** A private course looks the same as a missing one, so this can't say which. */
export default function CourseNotFound() {
  const session = useAuthSession()
  const { pathname } = useLocation()
  const signedOut = !session.isPending && !session.data

  return (
    <Container size="xs" pt="sm" pb={80} px={24}>
      <Stack gap="md" align="flex-start">
        <Title order={1}>We can't find that course</Title>
        <Text className="soft">
          It may be private or deleted.
          {signedOut && " If it's yours, sign in to open it."}
        </Text>
        <Group gap="sm">
          {signedOut && (
            <Button
              component={Link}
              to="/sign-in"
              onClick={() => saveReturnPath(pathname)}
            >
              Sign in
            </Button>
          )}
          <Button
            component={Link}
            to="/explore"
            variant="outline"
            color="gray.3"
          >
            See other courses
          </Button>
        </Group>
      </Stack>
    </Container>
  )
}
