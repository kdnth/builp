import type { Course, CourseType } from '../types/course'
import type { Cover } from '../types/cover'
import type { CodeLanguage } from '../types/codeLanguage'
import { ApiError, userMessage } from './apiError'
import { normalizeApiBaseUrl } from './apiBaseUrl'
import { getJWTToken } from './auth'

export { ApiError }

const RAW_API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

const API_URL = normalizeApiBaseUrl(RAW_API_URL)

function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return API_URL ? `${API_URL}${normalizedPath}` : normalizedPath
}

async function authorizedFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  // Public courses need no account. A failed token lookup means "not signed
  // in" here, so it must not stop the catalog from loading.
  const token = await getJWTToken().catch((err: unknown) => {
    console.error('Could not get an auth token.', err)
    return null
  })
  const headers = new Headers(init.headers)
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  return fetch(buildApiUrl(path), { ...init, headers })
}

function tryParseJson(value: string): unknown {
  try {
    return JSON.parse(value) as unknown
  } catch {
    return null
  }
}

async function ensureOk(
  response: Response,
  fallbackMessage: string,
): Promise<void> {
  if (response.ok) {
    return
  }
  const bodyText = await response.text().catch(() => '')
  console.error(
    `API error ${response.status} from ${response.url}: ${bodyText.slice(0, 2000)}`,
  )
  throw new ApiError(
    response.status,
    userMessage(response.status, tryParseJson(bodyText), fallbackMessage),
  )
}

async function parseOrThrow<T>(
  response: Response,
  fallbackMessage: string,
): Promise<T> {
  await ensureOk(response, fallbackMessage)
  return response.json() as Promise<T>
}

// For endpoints that respond with no body (204 No Content). Never calls
// response.json() - unlike parseOrThrow, that's not a fallback for an empty
// body, it's simply not part of this function's contract.
async function parseVoidOrThrow(
  response: Response,
  fallbackMessage: string,
): Promise<void> {
  await ensureOk(response, fallbackMessage)
}

// --- Courses ---------------------------------------------------------

export interface CourseAuthor {
  name: string
  verified: boolean
}

export type CourseVisibility = 'public' | 'link' | 'private'

export interface CourseSummary {
  id: string
  title: string
  course_type: CourseType
  unit_count: number
  lesson_count: number
  tags: string[]
  owner_user_id: string | null
  /** Null until its author has signed in since names were added. */
  author: CourseAuthor | null
  saved: boolean
  visibility: CourseVisibility
  /** An admin made it private, and only an admin can change that. */
  visibility_locked: boolean
  cover: Cover
}

export interface PaginatedCourses {
  items: CourseSummary[]
  total: number
}

export type CourseDetail = Course & {
  cover: Cover
  tags: string[]
  owner_user_id: string | null
  /** Null until its author has signed in since names were added. */
  author: CourseAuthor | null
  saved: boolean
  visibility: CourseVisibility
  /** An admin made it private, and only an admin can change that. */
  visibility_locked: boolean
  /** They're an admin, or they made it and it isn't locked. */
  can_set_visibility: boolean
}

export async function listCourses(params?: {
  q?: string
  tag?: string
  courseType?: CourseType
  ownerUserId?: string
  // "My Courses" membership: owned by this user OR saved by them.
  forUserId?: string
  limit?: number
  offset?: number
}): Promise<PaginatedCourses> {
  const query = new URLSearchParams()
  if (params?.q) query.set('q', params.q)
  if (params?.tag) query.set('tag', params.tag)
  if (params?.courseType) query.set('course_type', params.courseType)
  if (params?.ownerUserId) query.set('owner_user_id', params.ownerUserId)
  if (params?.forUserId) query.set('for_user_id', params.forUserId)
  if (params?.limit != null) query.set('limit', String(params.limit))
  if (params?.offset != null) query.set('offset', String(params.offset))
  const suffix = query.toString() ? `?${query.toString()}` : ''
  const response = await authorizedFetch(`/api/courses${suffix}`)
  return parseOrThrow(response, "We couldn't load the courses.")
}

export async function saveCourse(courseId: string): Promise<void> {
  const response = await authorizedFetch(`/api/courses/${courseId}/save`, {
    method: 'POST',
  })
  return parseVoidOrThrow(response, "We couldn't save this course.")
}

export async function unsaveCourse(courseId: string): Promise<void> {
  const response = await authorizedFetch(`/api/courses/${courseId}/save`, {
    method: 'DELETE',
  })
  return parseVoidOrThrow(response, "We couldn't remove this course.")
}

export async function getCourseFromApi(
  courseId: string,
): Promise<CourseDetail> {
  const response = await authorizedFetch(`/api/courses/${courseId}`)
  return parseOrThrow(response, "We couldn't load this course.")
}

export async function createCourseOnApi(course: Course): Promise<CourseDetail> {
  const response = await authorizedFetch('/api/courses', {
    method: 'POST',
    body: JSON.stringify(course),
  })
  return parseOrThrow(response, "We couldn't upload this course.")
}

export async function updateCourse(
  courseId: string,
  course: Course,
): Promise<CourseDetail> {
  const response = await authorizedFetch(`/api/courses/${courseId}`, {
    method: 'PUT',
    body: JSON.stringify(course),
  })
  return parseOrThrow(response, "We couldn't save your changes.")
}

export async function updateCourseTags(
  courseId: string,
  tags: string[],
): Promise<CourseSummary> {
  const response = await authorizedFetch(`/api/courses/${courseId}/tags`, {
    method: 'PATCH',
    body: JSON.stringify({ tags }),
  })
  return parseOrThrow(response, "We couldn't save your tags.")
}

export async function updateCourseCover(
  courseId: string,
  cover: Cover,
): Promise<CourseSummary> {
  const response = await authorizedFetch(`/api/courses/${courseId}/cover`, {
    method: 'PATCH',
    body: JSON.stringify(cover),
  })
  return parseOrThrow(response, "We couldn't save the cover.")
}

export async function setCourseVisibility(
  courseId: string,
  visibility: CourseVisibility,
  locked?: boolean,
): Promise<CourseSummary> {
  const response = await authorizedFetch(
    `/api/courses/${encodeURIComponent(courseId)}/visibility`,
    { method: 'PATCH', body: JSON.stringify({ visibility, locked }) },
  )
  return parseOrThrow(response, "That didn't save.")
}

export async function deleteCourse(courseId: string): Promise<void> {
  const response = await authorizedFetch(`/api/courses/${courseId}`, {
    method: 'DELETE',
  })
  return parseVoidOrThrow(response, "We couldn't delete this course.")
}

// --- The reader's shelf -------------------------------------------------

export interface ShelfBook extends CourseSummary {
  completed_count: number
  last_read_at: string | null
  next_lesson: { title: string; unit_id: string } | null
  displayed_at: string | null
}

export interface Shelf {
  books: ShelfBook[]
  display_limit: number
}

export async function getShelf(): Promise<Shelf> {
  const response = await authorizedFetch('/api/shelf')
  return parseOrThrow(response, "We couldn't load your courses.")
}

export async function setOnDisplay(
  courseId: string,
  onDisplay: boolean,
): Promise<void> {
  const response = await authorizedFetch(`/api/shelf/display/${courseId}`, {
    method: onDisplay ? 'PUT' : 'DELETE',
  })
  return parseVoidOrThrow(response, "That didn't save. Try again.")
}

// --- Progress ----------------------------------------------------------

export interface ProgressResponse {
  course_id: string
  completed_lesson_ids: string[]
}

export async function getProgress(courseId: string): Promise<ProgressResponse> {
  const response = await authorizedFetch(`/api/courses/${courseId}/progress`)
  return parseOrThrow(response, "We couldn't load your progress.")
}

export async function completeLesson(
  courseId: string,
  lessonId: string,
): Promise<void> {
  const response = await authorizedFetch(
    `/api/courses/${courseId}/progress/lessons/${lessonId}/complete`,
    { method: 'POST' },
  )
  await parseOrThrow(response, "We couldn't save your progress.")
}

// --- Course generation ---------------------------------------------------

export type GenerationJobStatus =
  'pending' | 'running' | 'succeeded' | 'failed' | 'refused'
// The API can still send 'units' for a job made before December 2026.
export type GenerationStage =
  'screening' | 'outline' | 'units' | 'lessons' | 'assembling'
export type CodePracticeChoice = CodeLanguage | 'none' | 'auto'
export type LearnerLevel = 'beginner' | 'intermediate' | 'advanced'
export type ReadingStyle = 'single' | 'interleaved'

export interface GenerationJob {
  id: string
  status: GenerationJobStatus
  topic: string
  audience: string
  /** null when we were asked to decide. */
  num_units: number | null
  lessons_per_unit: number | null
  course_type: CourseType
  language: CodePracticeChoice
  learning_goals: string | null
  level: LearnerLevel
  notes: string | null
  reading_style: ReadingStyle
  stage: GenerationStage | null
  lessons_total: number | null
  lessons_completed: number
  uses_free_credit: boolean
  course_id: string | null
  error: string | null
  refusal_category: string | null
  refusal_reason: string | null
  created_at: string
  updated_at: string
}

interface SharedCreateGenerationJobInput {
  topic: string
  audience: string
  /** Left out when we should decide. */
  num_units?: number
  lessons_per_unit?: number
  course_type: CourseType
  language: CodePracticeChoice
  learning_goals?: string | null
  level: LearnerLevel
  notes?: string | null
  reading_style: ReadingStyle
}

export type GenerationMode = 'free_credit' | 'provider_api_key'
export type SupportedGenerationProvider = 'anthropic'

export type CreateGenerationJobInput =
  | (SharedCreateGenerationJobInput & {
      generation_mode: 'free_credit'
      provider?: never
      provider_api_key?: never
    })
  | (SharedCreateGenerationJobInput & {
      generation_mode: 'provider_api_key'
      provider: SupportedGenerationProvider
      provider_api_key: string
    })

export async function createGenerationJob(
  input: CreateGenerationJobInput,
): Promise<GenerationJob> {
  const response = await authorizedFetch('/api/generation-jobs', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return parseOrThrow(response, "We couldn't start your course.")
}

export async function listGenerationJobs(): Promise<GenerationJob[]> {
  const response = await authorizedFetch('/api/generation-jobs')
  return parseOrThrow(response, "We couldn't check on your courses.")
}

export async function getGenerationJob(jobId: string): Promise<GenerationJob> {
  const response = await authorizedFetch(`/api/generation-jobs/${jobId}`)
  return parseOrThrow(response, "We couldn't check on your course.")
}

export type ReportKind = 'problem' | 'question' | 'idea' | 'appeal'
export type ReportStatus = 'new' | 'working' | 'done'

export interface ReportInput {
  kind: ReportKind
  message: string
  contact_email: string | null
  page: string | null
  page_detail: string | null
  error_detail: string | null
  job_id: string | null
  /** The locked course it is about. */
  course_id: string | null
}

export interface Report extends ReportInput {
  id: string
  status: ReportStatus
  user_id: string | null
  user_agent: string | null
  job: {
    status: string
    topic: string
    stage: string | null
    error: Record<string, unknown> | null
  } | null
  course: {
    id: string
    title: string
    visibility: CourseVisibility
    visibility_locked: boolean
    owner_user_id: string | null
    /** False when someone sent a course that isn't theirs. */
    sent_by_author: boolean
  } | null
  created_at: string
  updated_at: string
  notes: { author: string; body: string; created_at: string }[]
}

export async function sendReport(input: ReportInput): Promise<void> {
  const response = await authorizedFetch('/api/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return parseVoidOrThrow(response, "That didn't send.")
}

/** Changes the name on every course they made. */
export async function renameAuthor(name: string): Promise<CourseAuthor> {
  const response = await authorizedFetch('/api/authors/me', {
    method: 'PUT',
    body: JSON.stringify({ name }),
  })
  return parseOrThrow(response, "That didn't save.")
}

export interface HelpAnswer {
  id: string
  question: string
  text: string
  link: { label: string; to: string } | null
}

export interface HelpReply {
  /** `unknown` is about builp, but nothing we've written covers it. */
  kind: 'answer' | 'unknown' | 'off_topic'
  answers: HelpAnswer[]
}

/** Common questions that come with their answers. */
export async function getHelpStarters(): Promise<HelpAnswer[]> {
  const response = await authorizedFetch('/api/help/starters')
  return parseOrThrow(response, "We couldn't load the common questions.")
}

export async function askHelp(
  question: string,
  earlier: string[],
): Promise<HelpReply> {
  const response = await authorizedFetch('/api/help/ask', {
    method: 'POST',
    body: JSON.stringify({ question, earlier }),
  })
  return parseOrThrow(response, "The help chat isn't answering right now.")
}

/** Whether to show the Admin link. The API decides who can use the page. */
export async function isAdmin(): Promise<boolean> {
  const response = await authorizedFetch('/api/reports/access')
  const { allowed } = await parseOrThrow<{ allowed: boolean }>(
    response,
    "We couldn't check who you are.",
  )
  return allowed
}

export async function listReports(
  show: 'open' | 'done',
): Promise<{ items: Report[]; open_count: number }> {
  const response = await authorizedFetch(`/api/reports?show=${show}`)
  return parseOrThrow(response, "We couldn't load the reports.")
}

export async function setReportStatus(
  id: string,
  status: ReportStatus,
): Promise<Report> {
  const response = await authorizedFetch(`/api/reports/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
  return parseOrThrow(response, "That didn't save.")
}

export async function addReportNote(id: string, body: string): Promise<Report> {
  const response = await authorizedFetch(`/api/reports/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
  return parseOrThrow(response, "That note didn't save.")
}

export async function deleteReport(id: string): Promise<void> {
  const response = await authorizedFetch(`/api/reports/${id}`, {
    method: 'DELETE',
  })
  return parseVoidOrThrow(response, "We couldn't delete that.")
}

// --- Admin ---------------------------------------------------------------

export interface AdminCourse {
  id: string
  title: string
  author: CourseAuthor | null
  visibility: CourseVisibility
  /** An admin made it private, and only an admin can change that. */
  visibility_locked: boolean
  owner_user_id: string | null
  created_at: string
  written_by_ai: boolean
  saved_count: number
  /** People who finished at least one lesson. */
  reader_count: number
}

export interface AdminActivity {
  reports: Report[]
  courses: AdminCourse[]
  has_more: boolean
}

export interface WeekCount {
  this_week: number
  last_week: number
}

export interface FailedJob {
  id: string
  topic: string
  stage: string | null
  error_type: string | null
  error_message: string | null
  own_key: boolean
  created_at: string
}

export interface AdminOverview {
  open_reports: number
  people: number
  public_courses: number
  link_courses: number
  private_courses: number
  locked_courses: number
  new_people: WeekCount
  new_courses: WeekCount
  readers: WeekCount
  lessons_finished: WeekCount
  courses_written: WeekCount
  courses_failed: WeekCount
  topics_refused: WeekCount
  tokens_on_our_key: WeekCount
  recent_failures: FailedJob[]
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const response = await authorizedFetch('/api/admin/overview')
  return parseOrThrow(response, "We couldn't load the numbers.")
}

/** The newest reports and courses, `limit` of them together. */
export async function getAdminActivity(limit: number): Promise<AdminActivity> {
  const response = await authorizedFetch(`/api/admin/activity?limit=${limit}`)
  return parseOrThrow(response, "We couldn't load what's new.")
}

export async function listAllCourses(params: {
  q: string
  visibility: CourseVisibility | null
  limit: number
  offset: number
}): Promise<{ items: AdminCourse[]; total: number }> {
  const query = new URLSearchParams({
    q: params.q,
    limit: String(params.limit),
    offset: String(params.offset),
  })
  if (params.visibility) query.set('visibility', params.visibility)
  const response = await authorizedFetch(`/api/admin/courses?${query}`)
  return parseOrThrow(response, "We couldn't load the courses.")
}
