// The course editor's rules, kept free of React so they can be tested alone.

import { courseSchema } from '../../schemas/course'
import type { Course } from '../../types/course'
import type { InteractiveActivity } from '../../types/interactiveActivity'
import type { Lesson } from '../../types/lesson'
import type { LessonPage } from '../../types/lessonPage'
import type { ScenarioScene } from '../../types/scenario'
import type { TestCase } from '../../types/testCase'
import type { Unit } from '../../types/unit'

export const newId = () => crypto.randomUUID()

/** Fill-in-the-blank can be edited where a course has it, but not added. */
export const ADDABLE_ACTIVITIES = {
  multipleChoice: 'Multiple choice',
  matching: 'Matching',
  ordering: 'Put in order',
  categorize: 'Sort into groups',
  numeric: 'Work it out',
  scenario: 'What would you do?',
  spotMistake: 'Find the mistake',
  estimate: 'Take a guess',
} as const

export type AddableActivityType = keyof typeof ADDABLE_ACTIVITIES

export const PAGE_LABELS: Record<LessonPage['kind'], string> = {
  written: 'Reading',
  interactive: 'Activities',
  code: 'Code practice',
}

// --- Lists -----------------------------------------------------------------

export function replaceAt<T>(items: T[], index: number, value: T): T[] {
  return items.map((item, i) => (i === index ? value : item))
}

export function removeAt<T>(items: T[], index: number): T[] {
  return items.filter((_, i) => i !== index)
}

/** Where a picked item is once another is removed. Back to the first when it
 * was the one removed, so the author picks again. */
export function indexAfterRemoval(picked: number, removed: number): number {
  if (picked === removed) return 0
  return removed < picked ? picked - 1 : picked
}

export function moveItem<T>(items: T[], index: number, by: -1 | 1): T[] {
  const to = index + by
  if (to < 0 || to >= items.length) return items
  const next = [...items]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

// --- New content -----------------------------------------------------------

export function newScene(): ScenarioScene {
  const choice = { text: '', outcome: '' }
  return { id: newId(), text: '', choices: [choice, choice], correctIndex: 0 }
}

export function newActivity(type: AddableActivityType): InteractiveActivity {
  const id = newId()
  switch (type) {
    case 'multipleChoice':
      return { type, id, question: '', options: ['', ''], correctIndex: 0 }
    case 'matching':
      return {
        type,
        id,
        pairs: [0, 1].map(() => ({ id: newId(), term: '', definition: '' })),
      }
    case 'ordering':
      return { type, id, basis: '', items: ['', '', ''] }
    case 'categorize':
      return {
        type,
        id,
        categories: ['Group 1', 'Group 2'],
        items: [0, 1, 2].map((i) => ({
          id: newId(),
          text: '',
          category: `Group ${(i % 2) + 1}`,
        })),
      }
    case 'numeric':
      return { type, id, question: '', answer: NaN, tolerance: 0 }
    case 'scenario':
      return { type, id, setup: '', scenes: [newScene()] }
    case 'spotMistake':
      return {
        type,
        id,
        segments: ['', '', ''],
        mistakeIndex: 0,
        correction: '',
      }
    case 'estimate':
      return {
        type,
        id,
        question: '',
        min: 0,
        max: 100,
        step: 1,
        answer: NaN,
        tolerance: 5,
      }
  }
}

export function newPage(kind: LessonPage['kind'], title: string): LessonPage {
  switch (kind) {
    case 'written':
      return { kind, written: { id: newId(), title, markdown: '' } }
    case 'interactive':
      return {
        kind,
        practice: {
          id: newId(),
          title: `${title} check`,
          activities: [newActivity('multipleChoice')],
        },
      }
    case 'code':
      return {
        kind,
        practice: {
          type: 'function',
          id: newId(),
          title: 'Code practice',
          language: 'javascript',
          functionSignature: 'solve(value)',
          description: '',
          testSuite: [{ input: [1], expectedOutput: 1 }],
        },
      }
  }
}

export function newLesson(): Lesson {
  const title = 'New lesson'
  return { id: newId(), title, pages: [newPage('written', title)] }
}

export function newUnit(): Unit {
  return { id: newId(), title: 'New unit', lessons: [newLesson()] }
}

// --- Opening and saving ----------------------------------------------------

function pagesOf(lesson: Lesson): LessonPage[] {
  if (lesson.pages?.length) return lesson.pages
  return [
    ...(lesson.writtenLesson
      ? [{ kind: 'written' as const, written: lesson.writtenLesson }]
      : []),
    ...(lesson.codePractices ?? []).map((practice) => ({
      kind: 'code' as const,
      practice,
    })),
    ...(lesson.interactivePractices ?? []).map((practice) => ({
      kind: 'interactive' as const,
      practice,
    })),
  ]
}

/** The editable copy of a course. Lessons in the older shape become pages, so
 * the editor has one shape to deal with. Every id stays the same, because
 * learners' progress hangs on them. */
export function toDraft(course: Course): Course {
  return {
    id: course.id,
    title: course.title,
    courseType: course.courseType,
    forkedFromId: course.forkedFromId ?? null,
    units: course.units.map((unit) => ({
      id: unit.id,
      title: unit.title,
      lessons: unit.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        pages: pagesOf(lesson),
      })),
    })),
  }
}

/** A test case while it is being typed. The text is what the author sees. It
 * only becomes a value once it is valid JSON. */
export interface DraftTestCase extends TestCase {
  inputText?: string
  expectedText?: string
}

function parseJson(text: string): { value: unknown } | null {
  try {
    return { value: JSON.parse(text) as unknown }
  } catch {
    return null
  }
}

export function setTestInput(
  testCase: DraftTestCase,
  inputText: string,
): DraftTestCase {
  const parsed = parseJson(inputText)
  return Array.isArray(parsed?.value)
    ? { ...testCase, inputText, input: parsed.value }
    : { ...testCase, inputText }
}

export function setTestExpected(
  testCase: DraftTestCase,
  expectedText: string,
): DraftTestCase {
  const parsed = parseJson(expectedText)
  return parsed
    ? { ...testCase, expectedText, expectedOutput: parsed.value }
    : { ...testCase, expectedText }
}

export function testInputError(testCase: DraftTestCase): string | null {
  if (testCase.inputText === undefined) return null
  return Array.isArray(parseJson(testCase.inputText)?.value)
    ? null
    : 'Write a list, such as [1, "two"]'
}

export function testExpectedError(testCase: DraftTestCase): string | null {
  if (testCase.expectedText === undefined) return null
  return parseJson(testCase.expectedText)
    ? null
    : 'Write a value, such as 3, "text", or [1, 2]'
}

// --- Checking --------------------------------------------------------------

export interface DraftProblem {
  lessonId: string | null
  message: string
}

const FIELD_LABELS: Record<string, string> = {
  title: 'title',
  question: 'question',
  options: 'option',
  correctIndex: 'correct answer',
  basis: 'order rule',
  items: 'item',
  categories: 'group',
  pairs: 'pair',
  answer: 'answer',
  tolerance: 'tolerance',
  blanks: 'blank',
  accepted: 'accepted answer',
  functionSignature: 'function signature',
  testSuite: 'test',
  text: 'text',
  term: 'term',
  definition: 'definition',
  setup: 'opening',
  scenes: 'part',
  choices: 'choice',
  outcome: 'outcome',
  segments: 'sentence',
  mistakeIndex: 'wrong sentence',
  correction: 'correction',
  min: 'low end',
  max: 'high end',
  step: 'slider step',
  activities: 'activities',
  lessons: 'lessons',
  units: 'units',
  pages: 'pages',
}

type Issue = {
  code?: string
  path: PropertyKey[]
  message: string
  minimum?: number | bigint
  maximum?: number | bigint
  origin?: string
}

function explain(issue: Issue): string {
  if (issue.code === 'custom') return issue.message
  if (issue.code === 'too_small' && issue.origin === 'string') return 'is empty'
  if (issue.code === 'too_small' && issue.origin === 'array') {
    return Number(issue.minimum) === 1
      ? 'needs at least one'
      : `needs at least ${issue.minimum}`
  }
  if (issue.code === 'too_big' && issue.origin === 'array') {
    return `can have at most ${issue.maximum}`
  }
  if (issue.code === 'invalid_type') return 'is missing'
  return 'is not valid'
}

/** A course file can be missing anything, so nothing here is certain. */
type LooseCourse =
  | {
      units?: {
        title?: string
        lessons?: { id?: string; title?: string }[]
      }[]
    }
  | null
  | undefined

/** `units.0.lessons.2.pages.1.practice.activities.0.options.1` in words. */
function describe(draft: LooseCourse, issue: Issue): DraftProblem {
  const [, unitIndex, , lessonIndex, , pageIndex] = issue.path
  const unit = draft?.units?.[Number(unitIndex)]
  const lesson =
    lessonIndex === undefined ? undefined : unit?.lessons?.[Number(lessonIndex)]
  const place: string[] = []
  let rest = issue.path

  if (issue.path[0] === 'units' && unit) {
    place.push(unit.title || `Unit ${Number(unitIndex) + 1}`)
    rest = issue.path.slice(2)
    if (lesson) {
      place.push(lesson.title || `Lesson ${Number(lessonIndex) + 1}`)
      rest = issue.path.slice(4)
      if (pageIndex !== undefined) {
        place.push(`page ${Number(pageIndex) + 1}`)
        rest = issue.path.slice(6)
        if (rest[1] === 'activities' && rest.length > 2) {
          place.push(`activity ${Number(rest[2]) + 1}`)
          rest = rest.slice(3)
        }
      }
    }
  }

  const field = rest
    .filter((part) => part !== 'practice' && part !== 'written')
    .map((part) =>
      typeof part === 'number'
        ? String(part + 1)
        : (FIELD_LABELS[String(part)] ?? String(part)),
    )
    .join(' ')
  const where = place.length > 0 ? `${place.join(' › ')}: ` : ''
  return {
    lessonId: lesson?.id ?? null,
    message: `${where}${field ? `${field} ` : ''}${explain(issue)}`,
  }
}

/** Schema issues in a course file, in words. */
export function explainIssues(value: unknown, issues: unknown[]): string[] {
  return issues.map(
    (issue) => describe(value as LooseCourse, issue as Issue).message,
  )
}

/** Everything that stops a draft from being saved, in words the author can
 * act on. Empty when it can be saved. */
export function findProblems(draft: Course): DraftProblem[] {
  const result = courseSchema.safeParse(draft)
  const problems = result.success
    ? []
    : result.error.issues.map((issue) => describe(draft, issue as Issue))

  for (const unit of draft.units) {
    for (const lesson of unit.lessons) {
      lesson.pages?.forEach((page, pageIndex) => {
        if (page.kind !== 'code' || page.practice.type !== 'function') return
        page.practice.testSuite.forEach((testCase, index) => {
          const error = testInputError(testCase) ?? testExpectedError(testCase)
          if (!error) return
          problems.push({
            lessonId: lesson.id,
            message: `${unit.title} › ${lesson.title} › page ${pageIndex + 1}: test ${index + 1} is not valid. ${error}.`,
          })
        })
      })
    }
  }
  return problems
}

/** The document to send. The schema drops the editor's own fields. */
export function toCourse(draft: Course): Course {
  return courseSchema.parse(draft) as Course
}

// --- Unsaved work ----------------------------------------------------------
// Kept in the browser on every change, so a closed tab or a phone that drops
// the page does not lose an edit.

const storageKey = (courseId: string) => `course-draft:${courseId}`

export function storeDraft(draft: Course): void {
  try {
    localStorage.setItem(storageKey(draft.id), JSON.stringify(draft))
  } catch {
    // Full or blocked storage only costs the safety net.
  }
}

export function readStoredDraft(courseId: string): Course | null {
  try {
    const text = localStorage.getItem(storageKey(courseId))
    const draft = text ? (JSON.parse(text) as Course) : null
    return Array.isArray(draft?.units) ? draft : null
  } catch {
    return null
  }
}

export function clearStoredDraft(courseId: string): void {
  try {
    localStorage.removeItem(storageKey(courseId))
  } catch {
    // Nothing was stored.
  }
}
