export type FactName = 'build_year' | 'floor' | 'stage'

export interface Enrichment {
  sources: { source: string; url: string }[]
  filled: Partial<Record<FactName, number | string>>
  conflicts: Partial<Record<FactName, Record<string, number | string>>>
  energy_class: string | null
}

const FACT_LABELS: Record<FactName, string> = { build_year: 'год', floor: 'этаж', stage: 'стадия' }
const STAGE_LABELS: Record<string, string> = { off_plan: 'проект', under_construction: 'строится', completed: 'готова' }
const SOURCE_LABELS: Record<string, string> = { bazaraki: 'Bazaraki' }

const factText = (name: FactName, value: number | string) => {
  if (name === 'stage') return STAGE_LABELS[value] ?? String(value)
  if (name === 'floor' && value === 0) return 'ground'
  return String(value)
}

export const filledFloorText = (e: Enrichment | null) =>
  e?.filled.floor === undefined ? '' : `этаж ${factText('floor', e.filled.floor)}`

export const conflictTexts = (e: Enrichment | null) =>
  Object.entries(e?.conflicts ?? {}).map(([name, values]) => {
    const fact = name as FactName
    const parts = Object.entries(values).map(([source, value]) => `${SOURCE_LABELS[source] ?? source} ${factText(fact, value)}`)
    return `${FACT_LABELS[fact]}: ${parts.join(', ')}`
  })
