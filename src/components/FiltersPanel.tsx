import { ChevronDownIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { MultiChips, SingleChips } from '@/components/Chips'
import { DistrictPicker } from '@/components/DistrictPicker'
import { SelectField, TextField } from '@/components/Field'
import {
  BEDROOM_CHOICES,
  CITIES,
  CONDITION_OPTIONS,
  PV_OPTIONS,
  VAT_OPTIONS,
  type Deal,
  type Filters,
  type Segment,
} from '@/lib/filters'
import { useDistricts } from '@/lib/districts'
import type { Calc } from '@/lib/listings'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">{children}</CardContent>
    </Card>
  )
}

function CheckField({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5" />
      <Label htmlFor={id} className="leading-snug font-normal">{children}</Label>
    </div>
  )
}

export function FiltersPanel({ idPrefix, filters, onFilters, calc, onCalc, onReset }: {
  idPrefix: string
  filters: Filters
  onFilters: (patch: Partial<Filters>) => void
  calc: Calc
  onCalc: (patch: Partial<Calc>) => void
  onReset: () => void
}) {
  const id = (name: string) => `${idPrefix}-${name}`
  const { districts } = useDistricts()
  const changeCities = (cities: string[]) => {
    const kept = new Set(districts.filter((d) => cities.length === 0 || cities.includes(d.city)).map((d) => d.district))
    onFilters({ cities, districts: filters.districts.filter((d) => kept.has(d)) })
  }
  const text = (key: keyof Filters) => ({
    value: filters[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onFilters({ [key]: e.target.value }),
  })
  const calcNumber = (key: 'down' | 'rate' | 'term' | 'costs') => ({
    type: 'number',
    value: calc[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onCalc({ [key]: Number(e.target.value) }),
  })

  return (
    <div className="flex flex-col gap-3">
      <Section title="Что ищем">
        <SingleChips<Segment> label="Тип" value={filters.segment} options={[['apartment', 'Квартиры'], ['house', 'Дома']]} onChange={(segment) => onFilters({ segment })} />
        <SingleChips<Deal> label="Сделка" value={filters.deal} options={[['buy', 'Продажа'], ['rent', 'Аренда']]} onChange={(deal) => onFilters({ deal })} />
      </Section>

      <Section title="Где">
        <div className="grid gap-1.5">
          <span className="text-sm text-muted-foreground">Город</span>
          <MultiChips label="Город" value={filters.cities} options={CITIES.map((c) => [c, c])} onChange={changeCities} />
        </div>
        <DistrictPicker cities={filters.cities} value={filters.districts} onChange={(districts) => onFilters({ districts })} />
        <TextField id={id('sea')} label="До моря не дальше, км" type="number" min={0} max={50} step={0.5} placeholder="любое" {...text('sea')} />
      </Section>

      <Section title="Объект">
        <div className="grid grid-cols-2 gap-2">
          <TextField id={id('pmin')} label="Цена от, €" type="number" min={0} step={5000} {...text('pmin')} />
          <TextField id={id('pmax')} label="до, €" type="number" min={0} step={5000} {...text('pmax')} />
          <TextField id={id('smin')} label="Площадь от, м²" type="number" min={0} step={5} {...text('smin')} />
          <TextField id={id('smax')} label="до, м²" type="number" min={0} step={5} {...text('smax')} />
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm text-muted-foreground">Спальни</span>
          <MultiChips label="Спальни" value={filters.beds} options={BEDROOM_CHOICES} onChange={(beds) => onFilters({ beds })} />
        </div>
        <SelectField id={id('condition')} label="Состояние" value={filters.condition} options={CONDITION_OPTIONS} onChange={(condition) => onFilters({ condition })} />
        <TextField id={id('year')} label="Построен не раньше" type="number" min={1950} max={2030} step={1} placeholder="любой год" {...text('year')} />
        <TextField id={id('delivery')} label="Сдача не позже, год" type="number" min={2015} max={2040} step={1} placeholder="любой срок" {...text('delivery')} />
        <SelectField id={id('pv')} label="Фотовольтаика" value={filters.pv} options={PV_OPTIONS} onChange={(pv) => onFilters({ pv })} />
        <SelectField id={id('vat')} label="НДС" value={filters.vat} options={VAT_OPTIONS} onChange={(vat) => onFilters({ vat })} disabled={filters.deal === 'rent'} />
        <CheckField id={id('photos-ready')} checked={filters.photosReady} onChange={(photosReady) => onFilters({ photosReady })}>
          только с проверенными реальными фото
        </CheckField>
        <CheckField id={id('group-duplicates')} checked={filters.groupDuplicates} onChange={(groupDuplicates) => onFilters({ groupDuplicates })}>
          один объект — одна карточка (сводить объявления разных агентств)
        </CheckField>
        <CheckField id={id('hide-viewed')} checked={filters.hideViewed} onChange={(hideViewed) => onFilters({ hideViewed })}>
          скрыть просмотренные
        </CheckField>
        <CheckField id={id('hide-rejected')} checked={filters.hideRejected} onChange={(hideRejected) => onFilters({ hideRejected })}>
          скрыть отсеянные (строится по описанию, рендеры и стройка на фото, снято; стройку не скрывает, если задан срок сдачи или состояние «строится»)
        </CheckField>
      </Section>

      <Section title="Свежесть">
        <TextField id={id('days')} label="Появилось за последние, дней" type="number" min={1} step={1} placeholder="за всё время" {...text('days')} />
      </Section>

      <Card size="sm">
        <Collapsible>
          <CardHeader>
            <CollapsibleTrigger className="group flex w-full items-center justify-between text-left font-medium">
              Расчёт ипотеки (квартиры на продажу)
              <ChevronDownIcon className="size-4 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="grid gap-3 pt-3">
              <TextField id={id('down')} label="Взнос, %" min={0} max={100} step={5} {...calcNumber('down')} />
              <TextField id={id('rate')} label="Ставка, % годовых" min={0} max={20} step={0.1} {...calcNumber('rate')} />
              <TextField id={id('term')} label="Срок, лет" min={5} max={40} step={1} {...calcNumber('term')} />
              <TextField id={id('costs')} label="Расходы, % аренды" min={0} max={60} step={1} {...calcNumber('costs')} />
              <SelectField
                id={id('vat-rate')}
                label="Если НДС сверху, считать цену"
                value={calc.vatRate}
                options={[['0', 'как указана'], ['5', 'с НДС 5%'], ['19', 'с НДС 19%']]}
                onChange={(vatRate) => onCalc({ vatRate })}
              />
              <p className="text-xs text-muted-foreground">Аренда — оценка модели по похожим квартирам. Налоги, комиссии и сборы при покупке не учтены.</p>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      <Button variant="link" onClick={onReset}>Сбросить фильтры</Button>
    </div>
  )
}
