import { db } from './supabase'
import type { Enrichment } from './enrichment'
import { bedroomsIn, hidesRejected, type Filters } from './filters'

export const PAGE_SIZE = 40
export const VAT_ON_TOP = ['plus', 'likely_plus']
const VAT_NONE = ['included', 'likely_none']
const PHOTO_REJECTED = ['off_plan', 'removed', 'old']
const NEW_LISTING_DAYS = 3
const DAY_MS = 86_400_000

export interface Listing {
  id: number
  title: string
  segment: 'apartment' | 'house'
  listing_type: 'buy' | 'rent'
  property_type: string | null
  price: number
  sqm: number | null
  price_per_sqm: number | null
  bedrooms: number | null
  city: string
  district: string | null
  url: string
  lat: number | null
  lng: number | null
  photo_url: string | null
  first_seen_at: string | null
  est_rent: number | null
  est_rent_low: number | null
  est_rent_high: number | null
  est_basis: string | null
  est_yield: number | null
  sea_km: number | null
  build_year: number | null
  description_year: number | null
  listed_year: number | null
  delivery_year: number | null
  delivery_month: number | null
  age_verdict: string | null
  photo_verdict: string | null
  is_new_build: boolean | null
  vat: string | null
  pv: string | null
  dup_group: number | null
  dup_count: number
  source: string
  enrichment: Enrichment | null
  viewed_at: string | null
}

const COLUMNS = [
  'id', 'title', 'segment', 'listing_type', 'property_type', 'price', 'sqm', 'price_per_sqm', 'bedrooms',
  'city', 'district', 'url', 'lat', 'lng', 'photo_url', 'first_seen_at',
  'est_rent', 'est_rent_low', 'est_rent_high', 'est_basis', 'est_yield',
  'sea_km', 'build_year', 'description_year', 'listed_year:attrs->attrs__construction-year', 'delivery_year', 'delivery_month', 'age_verdict', 'photo_verdict', 'is_new_build', 'vat', 'pv', 'dup_group', 'dup_count', 'source', 'enrichment', 'viewed_at',
].join(',')

const ORDER: Record<Filters['sort'], [string, { ascending: boolean; nullsFirst?: boolean }]> = {
  newest: ['first_seen_at', { ascending: false }],
  price_asc: ['price', { ascending: true }],
  price_desc: ['price', { ascending: false }],
  ppsqm: ['price_per_sqm', { ascending: true, nullsFirst: false }],
  sea: ['sea_km', { ascending: true, nullsFirst: false }],
  yield: ['est_yield', { ascending: false, nullsFirst: false }],
}

export async function fetchListings(f: Filters, offset: number): Promise<{ rows: Listing[]; total: number }> {
  let q = db
    .from('residential_listings')
    .select(COLUMNS, { count: 'estimated' })
    .eq('status', 'active')
    .eq('segment', f.segment)
    .eq('listing_type', f.deal)
  if (f.cities.length) q = q.in('city', f.cities)
  if (f.districts.length) q = q.in('district', f.districts)
  if (f.sea !== '') q = q.lte('sea_km', Number(f.sea))
  if (f.pmin !== '') q = q.gte('price', Number(f.pmin))
  if (f.pmax !== '') q = q.lte('price', Number(f.pmax))
  if (f.smin !== '') q = q.gte('sqm', Number(f.smin))
  if (f.smax !== '') q = q.lte('sqm', Number(f.smax))
  if (f.beds.length) q = q.in('bedrooms', bedroomsIn(f.beds))
  if (f.condition === 'new_build') q = q.eq('is_new_build', true).neq('age_verdict', 'off_plan')
  if (f.condition === 'resale') q = q.eq('is_new_build', false).neq('age_verdict', 'off_plan')
  if (f.condition === 'off_plan') q = q.eq('age_verdict', 'off_plan')
  if (f.year !== '') q = q.gte('build_year', Number(f.year))
  if (f.delivery) q = q.lte('delivery_year', Number(f.delivery))
  if (f.pv === 'yes') q = q.eq('pv', 'yes')
  if (f.pv === 'yes_or_provision') q = q.in('pv', ['yes', 'provision'])
  if (f.deal === 'buy' && f.vat === 'plus') q = q.in('vat', VAT_ON_TOP)
  if (f.deal === 'buy' && f.vat === 'none') q = q.in('vat', VAT_NONE)
  if (f.photosReady || hidesRejected(f)) q = q.or('age_verdict.is.null,age_verdict.neq.off_plan')
  if (f.photosReady) q = q.eq('photo_verdict', 'ready')
  else if (hidesRejected(f)) q = q.or(`photo_verdict.is.null,photo_verdict.not.in.(${PHOTO_REJECTED.join(',')})`)
  if (f.groupDuplicates) q = q.eq('dup_primary', true)
  if (f.hideViewed) q = q.is('viewed_at', null)
  if (f.days !== '') q = q.gte('first_seen_at', new Date(Date.now() - Number(f.days) * DAY_MS).toISOString())

  const [column, options] = ORDER[f.sort]
  const { data, error, count } = await q.order(column, options).order('id').range(offset, offset + PAGE_SIZE - 1)
  if (error) throw new Error(error.message)
  const rows = (data as unknown as Listing[]).map((l) => ({
    ...l,
    price: Number(l.price),
    est_rent: l.est_rent === null ? null : Number(l.est_rent),
  }))
  return { rows, total: count ?? 0 }
}

export async function saveViewed(l: Listing, viewedAt: string | null): Promise<void> {
  const update = db.from('residential_listings').update({ viewed_at: viewedAt })
  const { error } = await (l.dup_group === null ? update.eq('id', l.id) : update.eq('dup_group', l.dup_group))
  if (error) throw new Error(error.message)
}

export type ListingGroup = Pick<Listing, 'dup_group' | 'dup_count'> & { ids: number[] }

async function fetchGroup(id: number): Promise<ListingGroup> {
  const { data, error } = await db.from('residential_listings').select('dup_group,dup_count').eq('id', id).single()
  if (error) throw new Error(error.message)
  const members = data.dup_group === null ? [] : await fetchDuplicates(data.dup_group)
  return { ...data, ids: members.map((m) => m.id) }
}

export async function linkListings(id: number, other: number): Promise<ListingGroup> {
  const { error } = await db.rpc('link_listings', { p_id: id, p_other: other })
  if (error) throw new Error(error.message)
  return fetchGroup(id)
}

export async function unlinkListing(id: number): Promise<void> {
  const { error } = await db.rpc('unlink_listing', { p_id: id })
  if (error) throw new Error(error.message)
}

export const listingIdFrom = (text: string) => {
  const id = /\/adv\/(\d+)|^\s*(\d+)\s*$/.exec(text)
  return id ? Number(id[1] ?? id[2]) : null
}

export async function fetchLinkedIds(ids: number[]): Promise<Set<number>> {
  const list = ids.join(',')
  const { data, error } = await db.from('listing_links').select('listing_id,other_id').or(`listing_id.in.(${list}),other_id.in.(${list})`)
  if (error) throw new Error(error.message)
  return new Set(data.flatMap((l) => [Number(l.listing_id), Number(l.other_id)]))
}

export interface DuplicateListing {
  id: number
  url: string
  price: number
  first_seen_at: string | null
  source: string
}

export async function fetchDuplicates(group: number): Promise<DuplicateListing[]> {
  const { data, error } = await db
    .from('residential_listings')
    .select('id,url,price,first_seen_at,source')
    .eq('dup_group', group)
    .eq('status', 'active')
    .order('price')
  if (error) throw new Error(error.message)
  return data.map((d) => ({ ...d, price: Number(d.price) }))
}

export async function fetchPriceHistory(listingId: number): Promise<string> {
  const { data, error } = await db
    .from('residential_price_history')
    .select('price,seen_at')
    .eq('listing_id', listingId)
    .order('seen_at')
  if (error) return `не удалось загрузить: ${error.message}`
  if (data.length <= 1) return 'цена не менялась'
  return data.map((h) => `${eur.format(h.price)} (${new Date(h.seen_at).toLocaleDateString('ru-RU')})`).join(' → ')
}

export const eur = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const count = new Intl.NumberFormat('ru-RU')

export const isRent = (l: Listing) => l.listing_type === 'rent'
export const isFromTelegram = (l: { source: string }) => l.source === 'telegram'
export const isOffPlan = (l: Listing) => l.age_verdict === 'off_plan' || l.photo_verdict === 'off_plan'
export const isFresh = (l: Listing) => l.first_seen_at !== null && Date.now() - Date.parse(l.first_seen_at) < NEW_LISTING_DAYS * DAY_MS

export function seaText(km: number | null) {
  if (km === null) return ''
  return km < 1 ? `${Math.round(km * 10) * 100} м до моря` : `${Number(km).toFixed(1).replace('.', ',')} км до моря`
}

export function roomsText(l: Listing) {
  if (l.bedrooms === null) return ''
  return l.bedrooms === 0 ? 'студия' : `${l.bedrooms} спал.`
}

export interface Calc {
  down: number
  rate: number
  term: number
  costs: number
  vatRate: '0' | '5' | '19'
}

export const DEFAULT_CALC: Calc = { down: 30, rate: 5, term: 25, costs: 20, vatRate: '0' }

export function monthlyPayment(principal: number, ratePct: number, years: number) {
  const months = years * 12
  const monthlyRate = ratePct / 100 / 12
  return monthlyRate === 0 ? principal / months : (principal * monthlyRate) / (1 - (1 + monthlyRate) ** -months)
}

export function mortgage(l: Listing, calc: Calc) {
  const rent = l.est_rent ?? 0
  const price = VAT_ON_TOP.includes(l.vat ?? '') ? l.price * (1 + Number(calc.vatRate) / 100) : l.price
  const payment = monthlyPayment(price * (1 - calc.down / 100), calc.rate, calc.term)
  const surplus = rent * (1 - calc.costs / 100) - payment
  return { price, payment, surplus, yieldPct: (rent * 1200) / price }
}
