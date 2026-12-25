export type Segment = 'apartment' | 'house'
export type Deal = 'buy' | 'rent'
export type Condition = 'any' | 'new_build' | 'resale' | 'off_plan'
export type Pv = 'any' | 'yes' | 'yes_or_provision'
export type VatFilter = 'any' | 'plus' | 'none'
export type Sort = 'newest' | 'price_asc' | 'price_desc' | 'ppsqm' | 'sea' | 'yield'

export interface Filters {
  segment: Segment
  deal: Deal
  cities: string[]
  districts: string[]
  sea: string
  pmin: string
  pmax: string
  smin: string
  smax: string
  beds: string[]
  condition: Condition
  year: string
  delivery: string
  pv: Pv
  vat: VatFilter
  photosReady: boolean
  hideRejected: boolean
  days: string
  sort: Sort
  groupDuplicates: boolean
  hideViewed: boolean
}

export type RuleFilters = Omit<Filters, 'days' | 'sort' | 'groupDuplicates' | 'hideViewed'>

export const CITIES = ['Limassol', 'Larnaca', 'Paphos', 'Nicosia', 'Famagusta']
export const FOUR_OR_MORE = '4'
export const FOUR_OR_MORE_BEDROOMS = [4, 5, 6, 7, 8, 9, 10, 11, 12]
export const BEDROOM_CHOICES: [string, string][] = [['0', 'студия'], ['1', '1'], ['2', '2'], ['3', '3'], [FOUR_OR_MORE, '4+']]

export const DEFAULT_FILTERS: Filters = {
  segment: 'apartment', deal: 'buy', cities: [], districts: [], sea: '',
  pmin: '', pmax: '', smin: '', smax: '', beds: [], condition: 'any', year: '', delivery: '',
  pv: 'any', vat: 'any', photosReady: false, hideRejected: true, days: '', sort: 'newest', groupDuplicates: true, hideViewed: false,
}

export const CONDITION_OPTIONS: [Condition, string][] = [
  ['any', 'любое'],
  ['new_build', 'новостройка (сдана, никто не жил)'],
  ['resale', 'вторичка'],
  ['off_plan', 'строится'],
]
export const PV_OPTIONS: [Pv, string][] = [['any', 'неважно'], ['yes', 'есть'], ['yes_or_provision', 'есть или подготовка']]
export const VAT_OPTIONS: [VatFilter, string][] = [
  ['any', 'неважно'],
  ['plus', 'НДС сверху (явно или вероятно)'],
  ['none', 'без НДС (явно или вероятно)'],
]
export const SORT_OPTIONS: [Sort, string][] = [
  ['newest', 'Сначала новые объявления'],
  ['price_asc', 'Дешевле'],
  ['price_desc', 'Дороже'],
  ['ppsqm', 'Дешевле за м²'],
  ['sea', 'Ближе к морю'],
  ['yield', 'Выше доходность'],
]

const CONDITION_TEXT: Partial<Record<Condition, string>> = { new_build: 'новостройка', resale: 'вторичка', off_plan: 'строится' }
const PV_TEXT: Partial<Record<Pv, string>> = { yes: 'фотовольтаика', yes_or_provision: 'фотовольтаика или подготовка' }
const VAT_TEXT: Partial<Record<VatFilter, string>> = { plus: 'НДС сверху', none: 'без НДС' }

export const wantsOffPlan = (f: RuleFilters) => f.condition === 'off_plan' || Boolean(f.delivery)
export const hidesRejected = (f: RuleFilters) => f.hideRejected && !wantsOffPlan(f)

export const bedroomsIn = (beds: string[]) => beds.flatMap((b) => (b === FOUR_OR_MORE ? FOUR_OR_MORE_BEDROOMS : [Number(b)]))

export function ruleFilters({ days: _days, sort: _sort, groupDuplicates: _groupDuplicates, hideViewed: _hideViewed, ...rest }: Filters): RuleFilters {
  return rest
}

function range(min: string, max: string, unit: string) {
  if (min !== '' && max !== '') return `${min}–${max}${unit}`
  if (min !== '') return `от ${min}${unit}`
  return max !== '' ? `до ${max}${unit}` : ''
}

const DISTRICTS_LISTED = 3

function districtsText(districts: string[]) {
  const names = districts.map((d) => d.replace(/^\p{L}+ - /u, ''))
  if (names.length === 0) return ''
  const shown = names.slice(0, DISTRICTS_LISTED).join(', ')
  const rest = names.length - DISTRICTS_LISTED
  return `районы: ${shown}${rest > 0 ? ` и ещё ${rest}` : ''}`
}

export function describeFilters(f: RuleFilters): string {
  const beds = f.beds.map((b) => (b === '0' ? 'студия' : b === FOUR_OR_MORE ? '4+' : b))
  return [
    `${f.segment === 'house' ? 'Дома' : 'Квартиры'}, ${f.deal === 'rent' ? 'аренда' : 'продажа'}`,
    f.cities.length ? f.cities.join(', ') : 'все города',
    districtsText(f.districts),
    f.sea !== '' ? `до моря ≤ ${f.sea} км` : '',
    range(f.pmin, f.pmax, ' €'),
    range(f.smin, f.smax, ' м²'),
    beds.length ? `спальни: ${beds.join(', ')}` : '',
    CONDITION_TEXT[f.condition] ?? '',
    f.year !== '' ? `построен с ${f.year}` : '',
    f.delivery ? `сдача до ${f.delivery}` : '',
    PV_TEXT[f.pv] ?? '',
    f.deal === 'buy' ? (VAT_TEXT[f.vat] ?? '') : '',
    f.photosReady ? 'только реальные фото' : f.hideRejected ? 'без отсеянных' : '',
  ].filter(Boolean).join(' · ')
}
