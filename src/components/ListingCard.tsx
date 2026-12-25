import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { buildYearText } from '@/lib/buildYear'
import { conflictTexts, filledFloorText } from '@/lib/enrichment'
import { cn } from '@/lib/utils'
import {
  eur,
  fetchDuplicates,
  fetchPriceHistory,
  isFresh,
  isFromTelegram,
  isOffPlan,
  isRent,
  mortgage,
  roomsText,
  seaText,
  VAT_ON_TOP,
  type Calc,
  type DuplicateListing,
  type Listing,
} from '@/lib/listings'

type Tone = 'good' | 'warn' | 'plain'

const TONE: Record<Tone, string> = {
  good: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  warn: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  plain: '',
}

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const deliveryText = (l: Listing) => (l.delivery_month ? `${MONTHS[l.delivery_month - 1]} ${l.delivery_year}` : String(l.delivery_year))

function stateTags(l: Listing): [Tone, string][] {
  const tags: [Tone, string][] = []
  if (isFromTelegram(l)) tags.push(['plain', 'из Telegram'])
  if (isOffPlan(l)) tags.push(['warn', 'строится'])
  else if (l.is_new_build) tags.push(['good', 'новостройка'])
  else if (l.is_new_build === false) tags.push(['plain', 'вторичка'])
  if (l.delivery_year) tags.push(['plain', `сдача: ${deliveryText(l)}`])
  if (l.photo_verdict === 'ready') tags.push(['good', 'фото: готовая'])
  if (l.photo_verdict === 'removed') tags.push(['warn', 'снято'])
  if (l.photo_verdict === 'old') tags.push(['warn', 'фото: старая'])
  if (l.photo_verdict === 'unclear') tags.push(['plain', 'фото похожи на рендеры'])
  if (l.pv === 'yes') tags.push(['good', '☀️ фотовольтаика'])
  if (l.pv === 'provision') tags.push(['plain', '☀️ подготовка под фотовольтаику'])
  if (isFresh(l)) tags.push(['good', 'новое объявление'])
  return tags
}

function Prices({ l }: { l: Listing }) {
  if (isRent(l)) {
    return <span className="text-base font-semibold tabular-nums whitespace-nowrap">{eur.format(l.price)}<span className="font-normal text-muted-foreground">/мес</span></span>
  }
  const price = <span className="text-base font-semibold tabular-nums whitespace-nowrap">{eur.format(l.price)}</span>
  if (!VAT_ON_TOP.includes(l.vat ?? '')) {
    const note = l.vat === 'included' ? 'НДС включён / не взимается' : l.vat === 'likely_none' ? 'вероятно без НДС' : ''
    return <>{price}{note && <span className="text-xs text-muted-foreground">{note}</span>}</>
  }
  return (
    <>
      {price}
      <span className="text-xs text-amber-700 dark:text-amber-400">{l.vat === 'plus' ? 'НДС сверху' : 'вероятно НДС сверху'}:</span>
      <span className="flex flex-wrap gap-x-2.5 text-xs sm:justify-end">
        <span>с 5% <b className="tabular-nums">{eur.format(l.price * 1.05)}</b></span>
        <span>с 19% <b className="tabular-nums">{eur.format(l.price * 1.19)}</b></span>
      </span>
    </>
  )
}

function Mortgage({ l, calc }: { l: Listing; calc: Calc }) {
  if (isRent(l) || l.segment !== 'apartment' || l.est_rent === null) return null
  const m = mortgage(l, calc)
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-dashed pt-2 text-sm">
      <Badge className={cn('tabular-nums', m.surplus >= 0 ? TONE.good : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300')}>
        {m.surplus >= 0 ? '+' : '−'}{eur.format(Math.abs(m.surplus))}/мес
      </Badge>
      <span>
        аренда ≈ <span className="font-medium tabular-nums">{eur.format(l.est_rent)}</span> ({eur.format(l.est_rent_low ?? 0)}–{eur.format(l.est_rent_high ?? 0)}
        {l.est_basis === 'city' ? ', по городу' : ''})
      </span>
      <span>платёж <span className="font-medium tabular-nums">{eur.format(m.payment)}</span>{m.price !== l.price ? ` от ${eur.format(m.price)}` : ''}</span>
      <span>доходность {m.yieldPct.toFixed(1).replace('.', ',')}%</span>
    </div>
  )
}

const LISTINGS_WORD: Record<string, string> = { one: 'объявление', few: 'объявления', many: 'объявлений', other: 'объявления' }
const plural = new Intl.PluralRules('ru-RU')

function AgencyFacts({ l }: { l: Listing }) {
  if (!l.enrichment) return null
  return (
    <div className="grid gap-0.5 text-sm text-muted-foreground">
      <p className="flex flex-wrap gap-x-3">
        {l.enrichment.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener" className="text-foreground hover:underline">есть на {s.source}</a>
        ))}
      </p>
      {conflictTexts(l.enrichment).map((text) => <p key={text} className="text-amber-700 dark:text-amber-400">расхождение — {text}</p>)}
    </div>
  )
}

function Duplicates({ l }: { l: Listing }) {
  const [items, setItems] = useState<DuplicateListing[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (l.dup_group === null || l.dup_count < 2) return null
  const others = (items ?? []).filter((d) => d.id !== l.id)
  const load = async () => {
    try {
      setItems(await fetchDuplicates(l.dup_group!))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <div className="text-sm">
      {items === null ? (
        <Button variant="link" size="sm" className="h-auto p-0" onClick={load}>
          ещё {l.dup_count - 1} {LISTINGS_WORD[plural.select(l.dup_count - 1)]} этого объекта
        </Button>
      ) : (
        <ul className="grid gap-0.5 text-muted-foreground">
          {others.map((d) => (
            <li key={d.id}>
              <a href={d.url} target="_blank" rel="noopener" className="text-foreground hover:underline">{isFromTelegram(d) ? 'пост в Telegram' : `объявление ${d.id}`}</a>
              {' · '}<span className="tabular-nums">{eur.format(d.price)}</span>
              {d.first_seen_at ? ` · с ${new Date(d.first_seen_at).toLocaleDateString('ru-RU')}` : ''}
            </li>
          ))}
          {others.length === 0 && <li>других активных объявлений нет</li>}
        </ul>
      )}
      {error && <p className="text-destructive">Не удалось загрузить: {error}</p>}
    </div>
  )
}

export function ListingCard({ l, calc }: { l: Listing; calc: Calc }) {
  const [history, setHistory] = useState<string | null>(null)
  const meta = [
    `${l.city}${l.district ? `, ${l.district}` : ''}`,
    l.property_type ?? '',
    roomsText(l),
    l.sqm ? `${Math.round(l.sqm)} м²` : '',
    !isRent(l) && l.price_per_sqm ? `${eur.format(l.price_per_sqm)}/м²` : '',
    buildYearText(l.build_year, l.description_year, l.listed_year),
    filledFloorText(l.enrichment),
    l.enrichment?.energy_class ? `энергокласс ${l.enrichment.energy_class}` : '',
    seaText(l.sea_km),
  ].filter(Boolean)

  return (
    <Card className="grid gap-0 py-0 sm:grid-cols-[200px_minmax(0,1fr)]">
      <a href={l.url} target="_blank" rel="noopener" className="block min-h-36 bg-muted">
        {l.photo_url
          ? <img src={l.photo_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full max-h-56 object-cover sm:max-h-none" />
          : <div className="grid h-full min-h-36 place-items-center text-sm text-muted-foreground">нет фото</div>}
      </a>
      <div className="grid min-w-0 gap-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <a href={l.url} target="_blank" rel="noopener" className="min-w-0 flex-[1_1_220px] font-medium hover:underline">{l.title}</a>
          <div className="flex flex-col items-start gap-0.5 sm:items-end sm:text-right"><Prices l={l} /></div>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {meta.map((m) => <span key={m}>{m}</span>)}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {stateTags(l).map(([tone, text]) => <Badge key={text} variant="secondary" className={TONE[tone]}>{text}</Badge>)}
        </div>
        <Mortgage l={l} calc={calc} />
        <Duplicates l={l} />
        <AgencyFacts l={l} />
        <div>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={async () => setHistory(await fetchPriceHistory(l.id))}>
            история цены
          </Button>
          {history && <p className="text-sm text-muted-foreground">{history}</p>}
        </div>
      </div>
    </Card>
  )
}
