import type { WrittenLesson } from '../../types/writtenLesson'
import LessonMarkdown from './LessonMarkdown'

interface WrittenLessonViewProps {
  view: WrittenLesson
}

export default function WrittenLessonView({ view }: WrittenLessonViewProps) {
  return <LessonMarkdown>{view.markdown}</LessonMarkdown>
}
