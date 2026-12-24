import { useParams } from 'react-router-dom'
import { readerKey } from '../helpers/readingPlace'
import { useAuthSession } from '../lib/auth'

/** What this reader's work in the open course is kept under. */
export function useReaderKey(): string {
  const { courseId = '' } = useParams<{ courseId: string }>()
  return readerKey(useAuthSession().data?.user.id, courseId)
}
