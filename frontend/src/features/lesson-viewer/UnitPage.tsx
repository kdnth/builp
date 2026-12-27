import { Center, Loader } from '@mantine/core'
import { Navigate, useParams } from 'react-router-dom'
import { useCourse } from '../../hooks/useCourse'
import { useCourseProgressContext } from '../../hooks/CourseProgressContext'
import { isUnitUnlocked } from '../../helpers/progress'
import LoadError from '../layout/LoadError'
import UnitComponent from './UnitComponent'

export default function UnitPage() {
  const { courseId, unitId } = useParams<{ courseId: string; unitId: string }>()
  const { course, loading, notFound, error, refetch } = useCourse(courseId)
  const {
    completedLessonIds,
    markLessonComplete,
    loading: progressLoading,
  } = useCourseProgressContext()

  if (notFound) {
    // The course page explains what happened.
    return <Navigate to={`/courses/${courseId}`} replace />
  }

  if (error) {
    return <LoadError message={error} onRetry={refetch} />
  }

  // Both the unlock check below and the lesson to resume at depend on
  // progress, so neither can be decided before it has loaded.
  if (loading || !course || progressLoading) {
    return (
      <Center py={80}>
        <Loader />
      </Center>
    )
  }

  const unitIndex = course.units.findIndex((u) => u.id === unitId)
  if (
    unitIndex === -1 ||
    !course.saved ||
    !isUnitUnlocked(completedLessonIds, course, unitIndex)
  ) {
    return <Navigate to={`/courses/${course.id}`} replace />
  }

  return (
    <UnitComponent
      key={course.units[unitIndex].id}
      course={course}
      unitIndex={unitIndex}
      completedLessonIds={completedLessonIds}
      markLessonComplete={markLessonComplete}
    />
  )
}
