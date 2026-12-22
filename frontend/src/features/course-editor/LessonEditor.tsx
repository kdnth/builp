import {
  Badge,
  Button,
  Group,
  Menu,
  Paper,
  Stack,
  TextInput,
} from '@mantine/core'
import { PlusIcon } from '@phosphor-icons/react'
import type { Lesson } from '../../types/lesson'
import type { LessonPage } from '../../types/lessonPage'
import { RowActions } from './fields'
import { moveItem, newPage, PAGE_LABELS, removeAt, replaceAt } from './model'
import PageEditor from './PageEditor'

interface LessonEditorProps {
  value: Lesson
  onChange: (next: Lesson) => void
}

function pageId(page: LessonPage) {
  return page.kind === 'written' ? page.written.id : page.practice.id
}

export default function LessonEditor({ value, onChange }: LessonEditorProps) {
  const pages = value.pages ?? []
  const setPages = (next: LessonPage[]) => onChange({ ...value, pages: next })

  return (
    <Stack gap="md">
      <TextInput
        label="Lesson title"
        value={value.title}
        onChange={(e) => onChange({ ...value, title: e.currentTarget.value })}
      />
      {pages.map((page, index) => (
        <Paper
          key={pageId(page)}
          withBorder
          radius="md"
          p={{ base: 'sm', sm: 'md' }}
        >
          <Stack gap="sm">
            <Group justify="space-between" wrap="nowrap">
              <Badge variant="light">
                Page {index + 1}: {PAGE_LABELS[page.kind]}
              </Badge>
              <RowActions
                name={`page ${index + 1}`}
                index={index}
                count={pages.length}
                onMove={(by) => setPages(moveItem(pages, index, by))}
                onRemove={
                  pages.length > 1
                    ? () => {
                        if (window.confirm(`Delete page ${index + 1}?`)) {
                          setPages(removeAt(pages, index))
                        }
                      }
                    : undefined
                }
              />
            </Group>
            <PageEditor
              value={page}
              onChange={(next) => setPages(replaceAt(pages, index, next))}
            />
          </Stack>
        </Paper>
      ))}
      <Menu position="bottom-start">
        <Menu.Target>
          <Button
            variant="light"
            leftSection={<PlusIcon size={16} />}
            style={{ alignSelf: 'flex-start' }}
          >
            Add page
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {(Object.keys(PAGE_LABELS) as LessonPage['kind'][]).map((kind) => (
            <Menu.Item
              key={kind}
              onClick={() => setPages([...pages, newPage(kind, value.title)])}
            >
              {PAGE_LABELS[kind]}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </Stack>
  )
}
