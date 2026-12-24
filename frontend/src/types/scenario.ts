export interface ScenarioChoice {
  text: string
  /** What happens if you pick it. */
  outcome: string
}

export interface ScenarioScene {
  id: string
  text: string
  choices: ScenarioChoice[]
  correctIndex: number
}

export interface Scenario {
  type: 'scenario'
  id: string
  description?: string | null
  explanation?: string | null
  setup: string
  scenes: ScenarioScene[]
}
