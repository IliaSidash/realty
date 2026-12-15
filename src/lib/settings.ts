import { DEFAULT_FILTERS, type Filters } from './filters'
import { DEFAULT_CALC, type Calc } from './listings'

const SETTINGS_KEY = 'marketplace-v1'

const knownFilters = (saved: Record<string, unknown>): Filters =>
  Object.fromEntries(Object.entries(DEFAULT_FILTERS).map(([key, fallback]) => [key, saved[key] ?? fallback])) as unknown as Filters

export function loadSettings(): { filters: Filters; calc: Calc } {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')
    return { filters: knownFilters(saved.filters ?? {}), calc: { ...DEFAULT_CALC, ...saved.calc } }
  } catch {
    return { filters: { ...DEFAULT_FILTERS }, calc: { ...DEFAULT_CALC } }
  }
}

export function saveSettings(filters: Filters, calc: Calc) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ filters, calc }))
  } catch {
    return
  }
}
