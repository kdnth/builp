import type { CourseVisibility } from '../../lib/api'

export interface CourseAccess {
  visibility: CourseVisibility
  visibility_locked: boolean
}

export function accessLabel(access: CourseAccess): string {
  if (access.visibility === 'public') return 'Public'
  if (access.visibility === 'link') return 'Anyone with the link'
  return access.visibility_locked ? 'Locked' : 'Private'
}

export interface AccessChoice {
  label: string
  description: string
  visibility: CourseVisibility
  /** Only sent by admins. Without it the API decides. */
  locked?: boolean
}

const OPEN: AccessChoice[] = [
  {
    label: 'Public',
    description: 'In Explore, and anyone can read it.',
    visibility: 'public',
  },
  {
    label: 'Anyone with the link',
    description: 'Not in Explore. People can pass the link on.',
    visibility: 'link',
  },
]

/** What someone can switch a course to. An admin's "private" on someone
 * else's course is a lock, so they get to say which one they mean. */
export function accessChoices(someoneElses: boolean): AccessChoice[] {
  if (!someoneElses) {
    return [
      ...OPEN,
      {
        label: 'Private',
        description: 'Only you can find it.',
        visibility: 'private',
      },
    ]
  }
  return [
    ...OPEN,
    {
      label: 'Private',
      description: 'Its author can share it again.',
      visibility: 'private',
      locked: false,
    },
    {
      label: 'Locked',
      description: 'Private, and only an admin can change it.',
      visibility: 'private',
      locked: true,
    },
  ]
}
