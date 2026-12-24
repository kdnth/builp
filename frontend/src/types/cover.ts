/** Mirrors backend/app/covers.py. */
export const COVER_ARTS = [
  'loop',
  'grid',
  'nested',
  'dots',
  'lambda',
  'database',
  'network',
  'chip',
  'browser',
  'code',
  'graph',
  'coin',
  'bars',
  'shapes',
  'atom',
  'flask',
  'virus',
  'heart',
  'leaf',
  'paw',
  'moon',
  'globe',
  'speech',
  'music',
  'palette',
  'camera',
  'food',
  'ball',
  'column',
  'scales',
  'quill',
  'letter',
] as const

export type CoverArt = (typeof COVER_ARTS)[number]

export const COVER_COLOR_NAMES = [
  'yellow',
  'red',
  'green',
  'blue',
  'purple',
] as const

export type CoverColor = (typeof COVER_COLOR_NAMES)[number]

export interface Cover {
  art: CoverArt
  color: CoverColor
}
