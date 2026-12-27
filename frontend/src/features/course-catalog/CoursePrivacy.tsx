import { useState } from 'react'
import { Button, Group, Modal, Text } from '@mantine/core'
import { LockKeyIcon } from '@phosphor-icons/react'
import type { CourseDetail, CourseSummary } from '../../lib/api'
import ReportForm from '../help/ReportForm'
import VisibilityMenu from './VisibilityMenu'

/** On a course's page: who can see it, for whoever is in charge of it. */
export default function CoursePrivacy({
  course,
  isOwner,
  onChanged,
}: {
  course: CourseDetail
  /** Otherwise it's an admin looking. */
  isOwner: boolean
  onChanged: (course: CourseSummary) => void
}) {
  if (course.can_set_visibility) {
    return (
      <VisibilityMenu
        course={course}
        someoneElses={!isOwner}
        onChanged={onChanged}
      />
    )
  }
  return isOwner && course.visibility_locked ? (
    <LockedNotice course={course} />
  ) : null
}

function LockedNotice({ course }: { course: CourseDetail }) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Group gap="sm">
        <Group gap={8} wrap="nowrap" style={{ flex: '0 1 auto' }}>
          <LockKeyIcon
            size={20}
            weight="bold"
            aria-hidden="true"
            style={{ flex: 'none' }}
          />
          <Text>
            We've locked this course as private. You can still read and edit it.
          </Text>
        </Group>
        <Button
          size="sm"
          variant="outline"
          color="gray.3"
          onClick={() => setAsking(true)}
        >
          Ask about this
        </Button>
      </Group>
      <Modal
        opened={asking}
        onClose={() => setAsking(false)}
        title="Ask about your locked course"
        // A stray tap should not throw away what they wrote.
        closeOnClickOutside={false}
      >
        <ReportForm
          page={`/courses/${course.id}`}
          appealCourseId={course.id}
          doneLabel="Close"
          onDone={() => setAsking(false)}
        />
      </Modal>
    </>
  )
}
