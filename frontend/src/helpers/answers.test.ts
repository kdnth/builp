import { describe, expect, it } from 'vitest'
import { isAccepted, withCodeFence } from './answers'

describe('isAccepted', () => {
  it.each([
    ['curly double quotes', '\u201Cage\u201D', '"age"'],
    ['curly single quotes', '\u2018age\u2019', "'age'"],
    ['an autocorrected dash', 'i\u2014', 'i--'],
    ['a capital and spaces', ' Return ', 'return'],
  ])('allows %s', (_name, typed, accepted) => {
    expect(isAccepted(typed, ['other', accepted])).toBe(true)
  })

  it('still refuses a wrong answer', () => {
    expect(isAccepted('age', ['"age"', "'age'"])).toBe(false)
    expect(isAccepted('', ['a'])).toBe(false)
  })
})

describe('withCodeFence', () => {
  it.each([
    'function f(n) {\n  return {{blank}};\n}',
    'prices = [4]\n\nout = {{blank}}(prices)',
  ])('fences bare code', (code) => {
    expect(withCodeFence(code)).toBe(`\`\`\`\n${code}\n\`\`\``)
  })

  it.each([
    'One line with {{blank}} = 3;',
    'A paragraph.\n\nAnother with {{blank}}.',
    'Steps:\n\n- first\n  - {{blank}}',
    'Text\n\n```python\ndef f():\n    {{blank}}\n```',
  ])('leaves the rest alone', (text) => {
    expect(withCodeFence(text)).toBe(text)
  })
})
