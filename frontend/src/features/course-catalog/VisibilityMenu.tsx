import { useState } from 'react'
import { Button, Menu, Text } from '@mantine/core'
import {
  CaretDownIcon,
  CheckIcon,
  GlobeIcon,
  LinkIcon,
  LockIcon,
  LockKeyIcon,
} from '@phosphor-icons/react'
import {
  ApiError,
  setCourseVisibility,
  type CourseSummary,
} from '../../lib/api'
import {
  accessChoices,
  accessLabel,
  type AccessChoice,
  type CourseAccess,
} from './visibility'

function AccessIcon({ access }: { access: CourseAccess }) {
  const Icon = {
    public: GlobeIcon,
    link: LinkIcon,
    private: access.visibility_locked ? LockKeyIcon : LockIcon,
  }[access.visibility]
  return <Icon size={18} weight="bold" aria-hidden="true" />
}

/** Says who can open a course, and changes it. */
export default function VisibilityMenu({
  course,
  someoneElses,
  onChanged,
}: {
  course: CourseAccess & { id: string; title: string }
  /** An admin is changing a course they didn't make. */
  someoneElses: boolean
  onChanged: (course: CourseSummary) => void | Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const current = accessLabel(course)

  async function choose(choice: AccessChoice) {
    setSaving(true)
    setError(null)
    try {
      await onChanged(
        await setCourseVisibility(course.id, choice.visibility, choice.locked),
      )
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "That didn't save. Try again.",
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <Menu position="bottom-start" width={290}>
        <Menu.Target>
          <Button
            size="sm"
            variant="outline"
            color="gray.3"
            loading={saving}
            leftSection={<AccessIcon access={course} />}
            rightSection={<CaretDownIcon size={14} weight="bold" />}
            aria-label={`Who can see ${course.title}: ${current}`}
          >
            {current}
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>Who can see it</Menu.Label>
          {accessChoices(someoneElses).map((choice) => (
            <Menu.Item
              key={choice.label}
              disabled={choice.label === current}
              leftSection={
                <AccessIcon
                  access={{
                    visibility: choice.visibility,
                    visibility_locked: choice.locked ?? false,
                  }}
                />
              }
              rightSection={
                choice.label === current && (
                  <CheckIcon size={18} weight="bold" aria-label="Now" />
                )
              }
              onClick={() => void choose(choice)}
            >
              {choice.label}
              <Text size="xs" c="dimmed">
                {choice.description}
              </Text>
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
      {error && (
        <Text size="sm" c="red.3" role="alert">
          {error}
        </Text>
      )}
    </div>
  )
}
