export interface SpotMistake {
  type: 'spotMistake'
  id: string
  description?: string | null
  explanation?: string | null
  /** They read as one passage, and one of them is wrong. */
  segments: string[]
  mistakeIndex: number
  correction: string
}
