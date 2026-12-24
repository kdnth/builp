import { z } from 'zod'
import { COVER_ARTS, COVER_COLOR_NAMES } from '../types/cover'
import { estimateProblem } from '../helpers/estimate'

// Mirrors backend/app/schemas/course.py. Change both together. The refine()
// rules match course_problems() there.

const testCaseSchema = z.object({
  input: z.array(z.unknown()),
  expectedOutput: z.unknown(),
})

const writtenLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  markdown: z.string(),
})

const functionCodePracticeSchema = z.object({
  type: z.literal('function'),
  id: z.string().min(1),
  title: z.string().min(1),
  language: z.enum(['javascript', 'python']).default('javascript'),
  functionSignature: z.string().min(1),
  description: z.string(),
  testSuite: z.array(testCaseSchema).min(1),
})

const componentCodePracticeSchema = z.object({
  type: z.literal('component'),
  id: z.string().min(1),
  title: z.string().min(1),
  starterFiles: z.record(z.string(), z.string()),
  dependencies: z.record(z.string(), z.string()),
})

const codePracticeSchema = z.discriminatedUnion('type', [
  functionCodePracticeSchema,
  componentCodePracticeSchema,
])

const matchingPairSchema = z.object({
  id: z.string().min(1),
  term: z.string().min(1),
  definition: z.string().min(1),
})

const matchingActivitySchema = z.object({
  type: z.literal('matching'),
  id: z.string().min(1),
  description: z.string().nullish(),
  explanation: z.string().nullish(),
  pairs: z.array(matchingPairSchema).min(1),
})

const blankSchema = z.object({
  position: z.number().int().min(0),
  accepted: z.array(z.string().min(1)).min(1),
})

const fillBlankActivitySchema = z
  .object({
    type: z.literal('fillBlank'),
    id: z.string().min(1),
    description: z.string().nullish(),
    explanation: z.string().nullish(),
    text: z.string().min(1),
    blanks: z.array(blankSchema).min(1),
  })
  .refine(
    (activity) =>
      activity.text.split('{{blank}}').length - 1 === activity.blanks.length,
    { path: ['blanks'], message: 'needs one answer for each {{blank}}' },
  )

const multipleChoiceActivitySchema = z
  .object({
    type: z.literal('multipleChoice'),
    id: z.string().min(1),
    description: z.string().nullish(),
    explanation: z.string().nullish(),
    passage: z.string().nullish(),
    question: z.string().min(1),
    options: z.array(z.string().min(1)).min(2),
    optionExplanations: z.array(z.string()).nullish(),
    correctIndex: z.number().int().min(0),
  })
  .refine((activity) => activity.correctIndex < activity.options.length, {
    path: ['correctIndex'],
    message: 'must point at one of the options',
  })

const orderingActivitySchema = z.object({
  type: z.literal('ordering'),
  id: z.string().min(1),
  description: z.string().nullish(),
  explanation: z.string().nullish(),
  basis: z.string().min(1),
  items: z.array(z.string().min(1)).min(3).max(8),
})

const categorizeActivitySchema = z
  .object({
    type: z.literal('categorize'),
    id: z.string().min(1),
    description: z.string().nullish(),
    explanation: z.string().nullish(),
    categories: z.array(z.string().min(1)).min(2).max(4),
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          text: z.string().min(1),
          category: z.string().min(1),
        }),
      )
      .min(3)
      .max(8),
  })
  .refine(
    (activity) =>
      activity.items.every((item) =>
        activity.categories.includes(item.category),
      ),
    { path: ['items'], message: 'every item needs one of the groups' },
  )

const numericActivitySchema = z.object({
  type: z.literal('numeric'),
  id: z.string().min(1),
  description: z.string().nullish(),
  explanation: z.string().nullish(),
  question: z.string().min(1),
  answer: z.number(),
  tolerance: z.number().min(0).default(0),
  unit: z.string().nullish(),
})

const scenarioActivitySchema = z.object({
  type: z.literal('scenario'),
  id: z.string().min(1),
  description: z.string().nullish(),
  explanation: z.string().nullish(),
  setup: z.string().min(1),
  scenes: z
    .array(
      z
        .object({
          id: z.string().min(1),
          text: z.string().min(1),
          choices: z
            .array(
              z.object({ text: z.string().min(1), outcome: z.string().min(1) }),
            )
            .min(2)
            .max(4),
          correctIndex: z.number().int().min(0),
        })
        .refine((scene) => scene.correctIndex < scene.choices.length, {
          path: ['correctIndex'],
          message: 'must point at one of the choices',
        }),
    )
    .min(1)
    .max(5),
})

const spotMistakeActivitySchema = z
  .object({
    type: z.literal('spotMistake'),
    id: z.string().min(1),
    description: z.string().nullish(),
    explanation: z.string().nullish(),
    segments: z.array(z.string().min(1)).min(3).max(8),
    mistakeIndex: z.number().int().min(0),
    correction: z.string().min(1),
  })
  .refine((activity) => activity.mistakeIndex < activity.segments.length, {
    path: ['mistakeIndex'],
    message: 'must point at one of the sentences',
  })

const estimateActivitySchema = z
  .object({
    type: z.literal('estimate'),
    id: z.string().min(1),
    description: z.string().nullish(),
    explanation: z.string().nullish(),
    question: z.string().min(1),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    answer: z.number(),
    tolerance: z.number().min(0),
    unit: z.string().nullish(),
  })
  .superRefine((activity, context) => {
    const message = estimateProblem(activity)
    if (message) {
      context.addIssue({ code: 'custom', path: ['answer'], message })
    }
  })

const interactiveActivitySchema = z.discriminatedUnion('type', [
  matchingActivitySchema,
  fillBlankActivitySchema,
  multipleChoiceActivitySchema,
  orderingActivitySchema,
  categorizeActivitySchema,
  numericActivitySchema,
  scenarioActivitySchema,
  spotMistakeActivitySchema,
  estimateActivitySchema,
])

const interactivePracticeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  activities: z.array(interactiveActivitySchema).min(1),
})

const lessonPageSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('written'), written: writtenLessonSchema }),
  z.object({ kind: z.literal('code'), practice: codePracticeSchema }),
  z.object({
    kind: z.literal('interactive'),
    practice: interactivePracticeSchema,
  }),
])

const lessonSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    // The API sends null for a field that is not set.
    pages: z.array(lessonPageSchema).min(1).nullish(),
    writtenLesson: writtenLessonSchema.nullish(),
    codePractices: z.array(codePracticeSchema).default([]),
    interactivePractices: z.array(interactivePracticeSchema).default([]),
  })
  .refine((lesson) => lesson.pages || lesson.writtenLesson, {
    message: 'a lesson needs pages, or a writtenLesson',
  })

const unitSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  lessons: z.array(lessonSchema).min(1),
})

export const courseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  courseType: z.enum(['programming', 'general']).default('programming'),
  units: z.array(unitSchema).min(1),
  forkedFromId: z.string().min(1).nullable().optional(),
  // The server gives a course without one a cover from its title.
  cover: z
    .object({ art: z.enum(COVER_ARTS), color: z.enum(COVER_COLOR_NAMES) })
    .nullish(),
})

export type CourseInput = z.infer<typeof courseSchema>

export const courseJsonSchema = z.toJSONSchema(courseSchema, { io: 'input' })
