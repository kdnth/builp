import { describe, expect, it } from 'vitest'
import { courseSchema } from '../../schemas/course'
import type { Course } from '../../types/course'
import {
  ADDABLE_ACTIVITIES,
  explainIssues,
  findProblems,
  indexAfterRemoval,
  moveItem,
  newActivity,
  newLesson,
  newUnit,
  setTestExpected,
  setTestInput,
  toCourse,
  toDraft,
  type DraftTestCase,
} from './model'

// The shape the API sends for a course written before pages existed.
function oldCourse(): Course {
  return {
    id: 'c1',
    title: 'Course',
    courseType: 'programming',
    units: [
      {
        id: 'u1',
        title: 'Unit',
        lessons: [
          {
            id: 'l1',
            title: 'Lesson',
            pages: null,
            writtenLesson: { id: 'w1', title: 'Read', markdown: 'Hi' },
            codePractices: [
              {
                type: 'function',
                id: 'f1',
                title: 'Add',
                language: 'javascript',
                functionSignature: 'add(a, b)',
                description: '',
                testSuite: [{ input: [1, 2], expectedOutput: 3 }],
              },
            ],
            interactivePractices: [
              {
                id: 'i1',
                title: 'Check',
                activities: [
                  {
                    type: 'multipleChoice',
                    id: 'a1',
                    explanation: null,
                    question: '2 + 2?',
                    options: ['3', '4'],
                    correctIndex: 1,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  }
}

function lessonWith(activity: object): Course {
  const draft = toDraft(oldCourse())
  draft.units[0].lessons[0].pages = [
    {
      kind: 'interactive',
      practice: { id: 'i1', title: 'Check', activities: [activity as never] },
    },
  ]
  return draft
}

const messages = (draft: Course) => findProblems(draft).map((p) => p.message)

describe('opening a course', () => {
  it('turns an older lesson into pages and keeps every id', () => {
    const lesson = toDraft(oldCourse()).units[0].lessons[0]

    expect(lesson.id).toBe('l1')
    expect(lesson.pages?.map((page) => page.kind)).toEqual([
      'written',
      'code',
      'interactive',
    ])
  })

  it('can be saved unchanged', () => {
    const draft = toDraft(oldCourse())

    expect(messages(draft)).toEqual([])
    expect(toCourse(draft).units[0].lessons[0].pages).toHaveLength(3)
  })
})

describe('new content', () => {
  it('has unique ids', () => {
    expect(newUnit().id).not.toBe(newUnit().id)
    expect(newLesson().id).not.toBe(newLesson().id)
  })

  it('does not offer fill in the blank', () => {
    expect(Object.keys(ADDABLE_ACTIVITIES)).not.toContain('fillBlank')
  })

  it.each(['multipleChoice', 'matching', 'ordering', 'numeric'] as const)(
    'cannot be saved while a new %s activity is empty',
    (type) => {
      expect(messages(lessonWith(newActivity(type)))).not.toEqual([])
    },
  )
})

describe('problems', () => {
  it('say where they are, in words', () => {
    const problems = findProblems(
      lessonWith({
        type: 'multipleChoice',
        id: 'a',
        question: '',
        options: ['a', ''],
        correctIndex: 0,
      }),
    )

    expect(problems).toEqual([
      {
        lessonId: 'l1',
        message: 'Unit › Lesson › page 1 › activity 1: question is empty',
      },
      {
        lessonId: 'l1',
        message: 'Unit › Lesson › page 1 › activity 1: option 2 is empty',
      },
    ])
  })

  it('include an answer that is not one of the options', () => {
    const draft = lessonWith({
      type: 'multipleChoice',
      id: 'a',
      question: 'Q',
      options: ['a', 'b'],
      correctIndex: 2,
    })

    expect(messages(draft)[0]).toContain(
      'correct answer must point at one of the options',
    )
  })

  it('says what is wrong with a game in words', () => {
    const story = newActivity('scenario')
    if (story.type !== 'scenario') throw new Error('not a story')
    expect(messages(lessonWith(story)).join()).toMatch(
      /part 1 choice 1 outcome is empty/,
    )
    const guess = { ...newActivity('estimate'), question: 'Q', answer: 500 }
    expect(messages(lessonWith(guess)).join()).toMatch(
      /answer has to be between the two ends/,
    )
  })

  it('keeps pointing at the same item when another is removed', () => {
    expect(indexAfterRemoval(2, 0)).toBe(1)
    expect(indexAfterRemoval(1, 2)).toBe(1)
    expect(indexAfterRemoval(1, 1)).toBe(0)
  })

  it('include a number that is not filled in', () => {
    const draft = lessonWith({ ...newActivity('numeric'), question: 'Q' })

    expect(messages(draft)).toEqual([
      'Unit › Lesson › page 1 › activity 1: answer is missing',
    ])
  })
})

describe('test cases', () => {
  const testCase: DraftTestCase = { input: [1], expectedOutput: 1 }

  function draftWith(edited: DraftTestCase) {
    const draft = toDraft(oldCourse())
    const page = draft.units[0].lessons[0].pages![1]
    if (page.kind !== 'code' || page.practice.type !== 'function') throw Error()
    page.practice.testSuite = [edited]
    return draft
  }

  it('become values once the text is valid JSON', () => {
    const edited = setTestExpected(
      setTestInput(testCase, '["a", 2]'),
      '{"b": 1}',
    )
    const page = toCourse(draftWith(edited)).units[0].lessons[0].pages![1]

    expect(messages(draftWith(edited))).toEqual([])
    expect(page.kind === 'code' && page.practice).toMatchObject({
      testSuite: [{ input: ['a', 2], expectedOutput: { b: 1 } }],
    })
    expect(JSON.stringify(page)).not.toContain('inputText')
  })

  it('stop the save while the text is not valid', () => {
    expect(messages(draftWith(setTestInput(testCase, '[1,')))[0]).toContain(
      'test 1 is not valid',
    )
    expect(messages(draftWith(setTestInput(testCase, '3')))).toHaveLength(1)
    expect(messages(draftWith(setTestExpected(testCase, 'hi')))).toHaveLength(1)
  })
})

describe('moveItem', () => {
  it('swaps neighbours and stops at the ends', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
  })
})

describe('explainIssues', () => {
  it.each([
    ['null', null],
    ['a list', []],
    ['an empty object', {}],
    ['units that are not a list', { title: 'T', units: 3 }],
    ['a unit without lessons', { id: 'c', title: 'T', units: [{ id: 'u' }] }],
    ['a null lesson', { units: [{ title: 'U', lessons: [null] }] }],
  ])('describes a file that is %s without crashing', (_name, value) => {
    const result = courseSchema.safeParse(value)
    const problems = explainIssues(value, result.error?.issues ?? [])

    expect(problems.length).toBeGreaterThan(0)
    expect(problems.join()).not.toMatch(/undefined|expected|received/i)
  })
})
