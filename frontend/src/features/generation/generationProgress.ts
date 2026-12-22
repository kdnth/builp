import type { GenerationJob, GenerationStage } from '../../lib/api'

const REFUSAL_CATEGORY_LABELS: Record<string, string> = {
  operational_harm: 'Could cause harm',
  individual_medical_advice: 'Personal medical advice',
  individual_legal_advice: 'Personal legal advice',
  individual_financial_advice: 'Personal financial advice',
  sexual_content: 'Sexual content',
  hate_or_harassment: 'Hate or harassment',
}

export function refusalCategoryLabel(category: string | null) {
  if (!category || category === 'none') return "Can't make this one"
  return REFUSAL_CATEGORY_LABELS[category] ?? "Can't make this one"
}

const STAGE_LABELS: Record<GenerationStage, string> = {
  screening: 'Checking the topic',
  outline: 'Planning the course',
  units: 'Planning the units',
  lessons: 'Writing lessons',
  assembling: 'Putting it together',
}

const SHORT_STAGE_LABELS: Record<GenerationStage, string> = {
  screening: 'Checking',
  outline: 'Planning',
  units: 'Planning',
  lessons: 'Writing',
  assembling: 'Finishing',
}

export function isActiveJob(job: GenerationJob) {
  return job.status === 'pending' || job.status === 'running'
}

function lessonCounts(job: GenerationJob) {
  if (job.stage !== 'lessons' || !job.lessons_total) return null
  return {
    done: Math.min(job.lessons_completed, job.lessons_total),
    total: job.lessons_total,
  }
}

export function progressLabel(job: GenerationJob) {
  if (job.status === 'pending') return 'Waiting to start'
  if (job.status === 'succeeded') return 'Done'
  if (job.status === 'failed') return "Didn't work"
  if (job.status === 'refused') return "Can't make this one"
  return job.stage ? STAGE_LABELS[job.stage] : 'Starting'
}

export function shortProgressLabel(job: GenerationJob) {
  const counts = lessonCounts(job)
  if (counts) return `${counts.done}/${counts.total} lessons`
  if (job.status === 'pending') return 'Waiting to start'
  return job.stage ? SHORT_STAGE_LABELS[job.stage] : 'Starting'
}

export function lessonProgressText(job: GenerationJob) {
  const counts = lessonCounts(job)
  return counts ? `${counts.done} of ${counts.total} lessons written` : null
}

export function progressPercent(job: GenerationJob) {
  if (job.status === 'succeeded') return 100
  if (job.status === 'pending' || !job.stage) return 2
  switch (job.stage) {
    case 'screening':
      return 2
    case 'outline':
      return 5
    case 'units':
      return 10
    case 'lessons': {
      const counts = lessonCounts(job)
      return counts ? 10 + (85 * counts.done) / counts.total : 10
    }
    case 'assembling':
      return 97
  }
}
