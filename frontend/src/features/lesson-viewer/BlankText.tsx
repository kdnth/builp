import { TextInput } from '@mantine/core'
import { createContext, useContext } from 'react'
import type { Components } from 'react-markdown'
import { BLANK, withCodeFence } from '../../helpers/answers'
import LessonMarkdown from './LessonMarkdown'

interface Blanks {
  answers: string[]
  /** Null until the answers are checked. */
  results: boolean[] | null
  revealed: boolean
  disabled: boolean
  onChange: (index: number, value: string) => void
}

const BlanksContext = createContext<Blanks | null>(null)

interface HastNode {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

/** Puts a <blank-input> wherever the rendered text says {{blank}}, so a blank
 * can sit in a sentence, in `code`, or in a code block. */
function rehypeBlanks() {
  return (tree: HastNode) => {
    let index = 0
    function visit(node: HastNode) {
      node.children = node.children?.flatMap((child) => {
        if (child.type !== 'text' || !child.value?.includes(BLANK)) {
          visit(child)
          return [child]
        }
        return child.value.split(BLANK).flatMap((value, part): HastNode[] => {
          const text = { type: 'text', value }
          if (part === 0) return [text]
          const properties = { index: index++ }
          return [
            {
              type: 'element',
              tagName: 'blank-input',
              properties,
              children: [],
            },
            text,
          ]
        })
      })
    }
    visit(tree)
  }
}

function borderColor(result: boolean | undefined, revealed: boolean) {
  if (result === undefined) return undefined
  const color = !result ? 'red' : revealed ? 'yellow' : 'green'
  return `var(--mantine-color-${color}-filled)`
}

function BlankInput({ index }: { index?: number | string }) {
  const blanks = useContext(BlanksContext)
  const position = Number(index)
  const value = blanks?.answers[position]
  if (!blanks || value === undefined) return null
  const result = blanks.results?.[position]

  return (
    <TextInput
      component="input"
      display="inline-block"
      maw="100%"
      // Grows with the answer, so all of it can be read.
      w={`calc(${Math.max(value.length, 9)}ch + 28px)`}
      mx={4}
      my={3}
      style={{ verticalAlign: 'middle' }}
      value={value}
      onChange={(event) => blanks.onChange(position, event.currentTarget.value)}
      disabled={blanks.disabled}
      error={result === false}
      aria-label={`Blank ${position + 1}`}
      // Answers are often code, and a phone "corrects" it.
      autoCapitalize="none"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      styles={{
        input: {
          fontFamily: 'var(--mantine-font-family-monospace)',
          fontSize: 16,
          borderColor: borderColor(result, blanks.revealed),
        },
      }}
    />
  )
}

// Fixed, or every keystroke would replace the inputs and close the keyboard.
const plugins = [rehypeBlanks]
const components = { 'blank-input': BlankInput } as Components

export default function BlankText({
  text,
  ...blanks
}: Blanks & { text: string }) {
  return (
    <BlanksContext.Provider value={blanks}>
      <LessonMarkdown rehypePlugins={plugins} components={components}>
        {withCodeFence(text)}
      </LessonMarkdown>
    </BlanksContext.Provider>
  )
}
