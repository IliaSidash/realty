import type { RuleFilters } from './filters'

export interface MortgageTerms {
  down: number
  rate: number
  term: number
  costs: number
  minSurplus: number
  vatRate: number
}

export interface AlertRule {
  id: number
  name: string
  enabled: boolean
  filters: RuleFilters
  max_age_years: number | null
  mortgage: MortgageTerms | null
  max_per_run: number
}

export const DEFAULT_MORTGAGE: MortgageTerms = { down: 30, rate: 5, term: 25, costs: 20, minSurplus: -100, vatRate: 0 }
