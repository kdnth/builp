import { expect, it } from 'vitest'
import { COVER_ARTS, COVER_COLOR_NAMES } from '../../types/cover'
import { allLinkCards } from './linkCard'

it('has a card for every cover someone can pick', () => {
  const cards = allLinkCards()
  expect(cards.size).toBe(COVER_ARTS.length * COVER_COLOR_NAMES.length)
  expect(cards.has('/link-cards/paw-yellow.png')).toBe(true)
  // Two covers with the same picture would mean one of them is wrong.
  expect(new Set(cards.values()).size).toBe(cards.size)
})

it('leaves nothing for a page to fill in', () => {
  for (const [path, svg] of allLinkCards()) {
    expect(svg, path).not.toContain('var(')
  }
})
