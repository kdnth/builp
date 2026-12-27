import { describe, expect, it } from 'vitest'
import { accessChoices, accessLabel } from './visibility'

describe('accessChoices', () => {
  it.each([true, false])('has one choice for every state (%s)', (admin) => {
    const labels = accessChoices(admin).map((choice) => {
      // The label on the button has to match the choice that was picked.
      expect(
        accessLabel({
          visibility: choice.visibility,
          visibility_locked: choice.locked ?? false,
        }),
      ).toBe(choice.label)
      return choice.label
    })
    expect(new Set(labels).size).toBe(admin ? 4 : 3)
  })

  it('never offers an author a lock', () => {
    expect(
      accessChoices(false).some(({ locked }) => locked !== undefined),
    ).toBe(false)
  })
})
