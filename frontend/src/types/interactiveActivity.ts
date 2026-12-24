import type { Categorize } from './categorize'
import type { Estimate } from './estimate'
import type { FillBlank } from './fillBlank'
import type { Matching } from './matching'
import type { MultipleChoice } from './multipleChoice'
import type { Numeric } from './numeric'
import type { Ordering } from './ordering'
import type { Scenario } from './scenario'
import type { SpotMistake } from './spotMistake'

export type InteractiveActivity =
  | Matching
  | FillBlank
  | MultipleChoice
  | Ordering
  | Categorize
  | Numeric
  | Scenario
  | SpotMistake
  | Estimate
