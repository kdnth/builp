import { Alert, Button, Container, Stack, Text } from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'

interface LoadErrorProps {
  message: string
  onRetry: () => void
}

export default function LoadError({ message, onRetry }: LoadErrorProps) {
  return (
    <Container size="xs" py="xl">
      <Alert
        color="red"
        icon={<WarningCircleIcon weight="fill" />}
        radius="md"
        title="Well, that didn't work"
      >
        <Stack gap="sm" align="flex-start">
          <Text size="sm">{message}</Text>
          <Button size="xs" variant="light" color="red" onClick={onRetry}>
            Try again
          </Button>
        </Stack>
      </Alert>
    </Container>
  )
}
