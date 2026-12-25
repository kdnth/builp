import { strFromU8, unzipSync } from 'fflate'
import { expect, it } from 'vitest'
import { zipCourseSkill } from './courseSkillPlugin'

it('packs the skill the way Claude wants it', () => {
  const files = unzipSync(zipCourseSkill())

  expect(Object.keys(files).toSorted()).toEqual([
    'builp-course/LICENSE.txt',
    'builp-course/SKILL.md',
    'builp-course/references/format.md',
    'builp-course/scripts/finish_course.py',
  ])
  const [, header] = strFromU8(files['builp-course/SKILL.md']).split('---\n')
  const [, name] = header.match(/^name: (.+)$/m) ?? []
  const [, description] = header.match(/^description: (.+)$/m) ?? []
  expect(name).toBe('builp-course')
  expect(description.length).toBeLessThanOrEqual(1024)
})
