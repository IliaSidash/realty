import { BellPlusIcon, MapIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { FiltersPanel } from '@/components/FiltersPanel'
import { ListingCard } from '@/components/ListingCard'
import { DEFAULT_FILTERS, describeFilters, ruleFilters, SORT_OPTIONS, type Filters, type Sort } from '@/lib/filters'
import { count, fetchListings, PAGE_SIZE, saveViewed, type Calc, type Listing, type ListingGroup } from '@/lib/listings'
import { shortDistrict, type DistrictOutline } from '@/lib/districts'
import type { AlertRule } from '@/lib/rules'
import { loadSettings, saveSettings } from '@/lib/settings'
import { db } from '@/lib/supabase'

const REFETCH_DELAY_MS = 450
const ListingMap = lazy(() => import('@/components/ListingMap').then((m) => ({ default: m.ListingMap })))

export function Marketplace({ editing, onEditDone, onOpenAlerts }: {
  editing: AlertRule | null
  onEditDone: () => void
  onOpenAlerts: () => void
}) {
  const [initial] = useState(loadSettings)
  const [filters, setFilters] = useState<Filters>(initial.filters)
  const [calc, setCalc] = useState<Calc>(initial.calc)
  const [listings, setListings] = useState<Listing[]>([])
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const beforeEditing = useRef<Filters | null>(null)
  const requestId = useRef(0)

  useEffect(() => {
    if (!editing) return
    beforeEditing.current = filters
    setFilters((f) => ({ ...DEFAULT_FILTERS, ...editing.filters, sort: f.sort, days: '' }))
  }, [editing])

  useEffect(() => {
    if (!editing) saveSettings(filters, calc)
  }, [filters, calc, editing])

  const load = useCallback(async (f: Filters, offset: number) => {
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const { rows, total: found } = await fetchListings(f, offset)
      if (id !== requestId.current) return
      setListings((prev) => (offset === 0 ? rows : [...prev, ...rows]))
      setTotal(found)
      setHasMore(rows.length === PAGE_SIZE)
    } catch (e) {
      if (id === requestId.current) setError((e as Error).message)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => load(filters, 0), REFETCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [filters, load])

  const selected = listings.find((l) => l.id === selectedId)
  const loadedMatching = filters.hideViewed ? listings.filter((l) => !l.viewed_at).length : listings.length

  const markViewed = async (target: Listing, viewed: boolean) => {
    const viewedAt = viewed ? new Date().toISOString() : null
    const sameObject = (l: Listing) => l.id === target.id || (target.dup_group !== null && l.dup_group === target.dup_group)
    const apply = (value: string | null) => setListings((prev) => prev.map((l) => (sameObject(l) ? { ...l, viewed_at: value } : l)))
    apply(viewedAt)
    try {
      await saveViewed(target, viewedAt)
    } catch (e) {
      apply(target.viewed_at)
      toast.error(`Отметка не сохранилась: ${(e as Error).message}`)
    }
  }

  const regroup = (target: Listing, group: ListingGroup) => {
    const { ids, ...patch } = group
    const absorbed = (l: Listing) => filters.groupDuplicates && l.id !== target.id && ids.includes(l.id)
    setListings((prev) => prev.filter((l) => !absorbed(l)).map((l) => (l.id === target.id ? { ...l, ...patch } : l)))
    toast.success(group.dup_count > target.dup_count ? 'Объявления объединены' : 'Объявление отделено')
  }

  const patchFilters = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }))
  const toggleDistrict = ({ city, district }: DistrictOutline) => {
    const name = shortDistrict(city, district)
    const removing = filters.districts.includes(district)
    toast(removing ? `Район ${name} убран из фильтра` : `Район ${name} добавлен в фильтр`)
    patchFilters({ districts: removing ? filters.districts.filter((d) => d !== district) : [...filters.districts, district] })
  }
  const patchCalc = (patch: Partial<Calc>) => setCalc((c) => ({ ...c, ...patch }))

  const finishEditing = async (save: boolean) => {
    if (save && editing) {
      const { error: saveError } = await db
        .from('alert_rules')
        .update({ filters: ruleFilters(filters), updated_at: new Date().toISOString() })
        .eq('id', editing.id)
      if (saveError) {
        toast.error(`Не сохранилось: ${saveError.message}`)
        return
      }
      toast.success(`Фильтры алерта «${editing.name}» сохранены`)
    }
    if (beforeEditing.current) setFilters(beforeEditing.current)
    beforeEditing.current = null
    onEditDone()
    if (save) onOpenAlerts()
  }

  const createAlert = async () => {
    const f = ruleFilters(filters)
    const { error: insertError } = await db
      .from('alert_rules')
      .insert({ name: describeFilters(f).slice(0, 80), filters: f, max_age_years: null, mortgage: null })
    if (insertError) {
      toast.error(`Алерт не создан: ${insertError.message}`)
      return
    }
    toast.success('Алерт создан. Настройте его на вкладке «Алерты».')
    onOpenAlerts()
  }

  const panel = (prefix: string) => (
    <FiltersPanel
      idPrefix={prefix}
      filters={filters}
      onFilters={patchFilters}
      calc={calc}
      onCalc={patchCalc}
      onReset={() => setFilters(DEFAULT_FILTERS)}
    />
  )

  return (
    <div className="mx-auto grid max-w-7xl gap-5 px-4 pb-10 lg:grid-cols-[290px_minmax(0,1fr)]">
      <aside aria-label="Фильтры" className="hidden lg:block">{panel('side')}</aside>

      <section className="flex min-w-0 flex-col gap-3">
        {editing && (
          <Alert className="border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
            <AlertDescription>Фильтры алерта «{editing.name}». Ниже — то, что подходит сейчас.</AlertDescription>
            <AlertAction className="flex gap-2">
              <Button size="sm" onClick={() => finishEditing(true)}>Сохранить в алерт</Button>
              <Button size="sm" variant="ghost" onClick={() => finishEditing(false)}>Отмена</Button>
            </AlertAction>
          </Alert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {error ? `Не удалось загрузить: ${error}` : loading && listings.length === 0 ? 'Загрузка…' : `Найдено ≈${count.format(total)}, показано ${count.format(listings.length)}`}
          </span>
          <div className="flex flex-wrap gap-2">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="lg:hidden"><SlidersHorizontalIcon />Фильтры</Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[92vw] overflow-y-auto sm:max-w-sm">
                <SheetHeader><SheetTitle>Фильтры</SheetTitle></SheetHeader>
                <div className="px-4 pb-6">{panel('sheet')}</div>
              </SheetContent>
            </Sheet>
            <Select value={filters.sort} onValueChange={(sort) => patchFilters({ sort: sort as Sort })}>
              <SelectTrigger aria-label="Сортировка"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map(([v, text]) => <SelectItem key={v} value={v}>{text}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button variant={mapOpen ? 'secondary' : 'outline'} onClick={() => setMapOpen((o) => !o)}><MapIcon />Карта</Button>
            {!editing && <Button onClick={createAlert}><BellPlusIcon />Алерт по фильтрам</Button>}
          </div>
        </div>

        {mapOpen && (
          <Suspense fallback={<Skeleton className="h-[420px] rounded-xl" />}>
            <ListingMap listings={listings} districts={filters.districts} cities={filters.cities} onDistrictClick={toggleDistrict} selectedId={selectedId} onSelect={setSelectedId} />
          </Suspense>
        )}
        {mapOpen && selected && (
          <div className="relative rounded-xl ring-2 ring-primary">
            <ListingCard l={selected} calc={calc} onViewed={markViewed} onGrouped={regroup} />
            <Button variant="secondary" size="icon-sm" className="absolute -top-3 -right-3 rounded-full shadow" aria-label="Закрыть" onClick={() => setSelectedId(null)}>
              <XIcon />
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {listings.map((l) => <ListingCard key={l.id} l={l} calc={calc} onViewed={markViewed} onGrouped={regroup} />)}
          {loading && listings.length === 0 && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
          {!loading && !error && listings.length === 0 && (
            <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">Ничего не найдено. Ослабьте фильтры.</div>
          )}
        </div>
        {hasMore && (
          <Button variant="ghost" className="self-center" disabled={loading} onClick={() => load(filters, loadedMatching)}>
            {loading ? 'Загрузка…' : 'Показать ещё'}
          </Button>
        )}
      </section>
    </div>
  )
}
