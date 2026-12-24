export interface Estimate {
  type: 'estimate'
  id: string
  description?: string | null
  explanation?: string | null
  question: string
  min: number
  max: number
  step: number
  answer: number
  /** How far off still counts as close enough. */
  tolerance: number
  unit?: string | null
}
