import { Anchor, Button, List, Stack, Text, Title } from '@mantine/core'
import { DownloadSimpleIcon } from '@phosphor-icons/react'

// Anthropic moves these menus around, so link to their steps instead of
// repeating them.
const ADD_A_SKILL =
  'https://support.claude.com/en/articles/12512180-use-skills-in-claude'

/** The zip comes from courseSkillPlugin.ts. */
export default function CourseSkill() {
  return (
    <Stack gap="sm" mt="xl" component="section" aria-labelledby="course-skill">
      <Title order={2} id="course-skill">
        Don't have a file yet?
      </Title>
      <Text className="soft">
        If you use Claude, Anthropic's AI assistant, it can write one with you.
        Our skill teaches it how, and it can work from your own notes.
      </Text>
      <List type="ordered" spacing={6}>
        <List.Item>Download the skill. It's a small zip file.</List.Item>
        <List.Item>
          Add it to Claude.{' '}
          <Anchor href={ADD_A_SKILL} target="_blank" rel="noreferrer">
            Here's how
          </Anchor>
          . It's easiest on a computer.
        </List.Item>
        <List.Item>
          Ask for a course, like "Write a builp course about baking bread for
          total beginners."
        </List.Item>
        <List.Item>Upload the file it gives you here.</List.Item>
      </List>
      <Button
        component="a"
        href="/builp-course.zip"
        download
        variant="outline"
        color="gray.3"
        leftSection={<DownloadSimpleIcon size={18} />}
        style={{ alignSelf: 'flex-start' }}
      >
        Download the skill
      </Button>
    </Stack>
  )
}
