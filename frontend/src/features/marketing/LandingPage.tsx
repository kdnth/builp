import { Link } from 'react-router-dom'
import {
  Button,
  Container,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import {
  ChartLineUpIcon,
  CodeIcon,
  ListChecksIcon,
} from '@phosphor-icons/react'

const features = [
  {
    icon: CodeIcon,
    title: 'Write real code',
    description: 'Code right in the lesson and find out if it works.',
  },
  {
    icon: ListChecksIcon,
    title: 'Practice as you read',
    description:
      "Match, sort, and answer questions while it's all still fresh.",
  },
  {
    icon: ChartLineUpIcon,
    title: 'Pick up where you left off',
    description: 'Finish a lesson and the next one opens. We keep your place.',
  },
]

export default function LandingPage() {
  return (
    <Container size="md" py={80}>
      <Stack gap={60}>
        <Stack gap="md" align="center" ta="center">
          <Title order={1} size={42}>
            Take courses, your way
          </Title>
          <Text size="lg" c="dimmed" maw={520}>
            Tell builp what you want to learn and it makes you a course. Read a
            little, try it yourself, and keep going.
          </Text>
          <Group mt="md">
            <Button component={Link} to="/sign-up" size="md">
              Get started
            </Button>
            <Button component={Link} to="/sign-in" variant="default" size="md">
              Sign in
            </Button>
          </Group>
        </Stack>

        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="lg">
          {features.map((feature) => (
            <Paper key={feature.title} withBorder radius="md" p="lg">
              <Stack gap="xs">
                <feature.icon size={24} weight="fill" />
                <Text fw={600}>{feature.title}</Text>
                <Text size="sm" c="dimmed">
                  {feature.description}
                </Text>
              </Stack>
            </Paper>
          ))}
        </SimpleGrid>
      </Stack>
    </Container>
  )
}
