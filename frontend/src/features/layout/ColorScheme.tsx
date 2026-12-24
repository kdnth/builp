import { useLayoutEffect, type ReactNode } from 'react'
import {
  MantineProvider,
  useComputedColorScheme,
  type MantineColorScheme,
} from '@mantine/core'
import { useLocation } from 'react-router-dom'
import { theme } from '../../theme'
import { placeOf, type Place } from './place'

// A lesson is missing here because it follows the reader's own choice.
const FORCED: Partial<Record<Place, Exclude<MantineColorScheme, 'auto'>>> = {
  shelf: 'dark',
  making: 'light',
}

function ApplyToPage({ place }: { place: Place }) {
  const chosen = useComputedColorScheme('light', {
    getInitialValueInEffect: false,
  })
  const scheme = FORCED[place] ?? chosen

  // Mantine sets the scheme after the first paint, which would flash the
  // wrong colors when moving between a lesson and the shelf.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-mantine-color-scheme', scheme)
    root.setAttribute('data-place', place)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', scheme === 'dark' ? '#2a1140' : '#e1a5ff')
  }, [scheme, place])

  return null
}

export default function ColorScheme({ children }: { children: ReactNode }) {
  const place = placeOf(useLocation().pathname)
  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme="auto"
      forceColorScheme={FORCED[place]}
    >
      {children}
      <ApplyToPage place={place} />
    </MantineProvider>
  )
}
