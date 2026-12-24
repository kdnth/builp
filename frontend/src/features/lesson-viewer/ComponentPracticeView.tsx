import { Stack } from '@mantine/core'
import { Sandpack } from '@codesandbox/sandpack-react'
import type { CodePractice } from '../../types/codePractice'
import classes from './Lesson.module.css'

type ComponentPractice = Extract<CodePractice, { type: 'component' }>

interface ComponentPracticeViewProps {
  view: ComponentPractice
}

function detectTemplate(files: Record<string, string>): 'react-ts' | 'react' {
  const isTypeScript = Object.keys(files).some(
    (path) => path.endsWith('.ts') || path.endsWith('.tsx'),
  )
  return isTypeScript ? 'react-ts' : 'react'
}

export default function ComponentPracticeView({
  view,
}: ComponentPracticeViewProps) {
  return (
    <section className={classes.activity}>
      <Stack gap="sm">
        <Sandpack
          template={detectTemplate(view.starterFiles)}
          theme="auto"
          files={view.starterFiles}
          customSetup={{ dependencies: view.dependencies }}
          options={{ showConsole: true, editorHeight: 420 }}
        />
      </Stack>
    </section>
  )
}
