import { SlidersHorizontalIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { SelectField, TextField } from '@/components/Field'
import { DEFAULT_FILTERS, describeFilters } from '@/lib/filters'
import { count } from '@/lib/listings'
import { DEFAULT_MORTGAGE, type AlertRule, type MortgageTerms } from '@/lib/rules'
import { db } from '@/lib/supabase'

interface Draft {
  name: string
  enabled: boolean
  maxAge: string
  maxPerRun: string
  mortgageOn: boolean
  mortgage: Record<keyof MortgageTerms, string>
}

const toDraft = (rule: AlertRule): Draft => ({
  name: rule.name,
  enabled: rule.enabled,
  maxAge: rule.max_age_years === null ? '' : String(rule.max_age_years),
  maxPerRun: String(rule.max_per_run),
  mortgageOn: rule.mortgage !== null,
  mortgage: Object.fromEntries(
    Object.entries(rule.mortgage ?? DEFAULT_MORTGAGE).map(([k, v]) => [k, String(v)]),
  ) as Record<keyof MortgageTerms, string>,
})

const fromDraft = (d: Draft) => ({
  name: d.name.trim(),
  enabled: d.enabled,
  max_age_years: d.maxAge === '' ? null : Number(d.maxAge),
  max_per_run: Number(d.maxPerRun),
  mortgage: d.mortgageOn
    ? (Object.fromEntries(Object.entries(d.mortgage).map(([k, v]) => [k, Number(v)])) as unknown as MortgageTerms)
    : null,
  updated_at: new Date().toISOString(),
})

function useDeliveries(ruleId: number) {
  const [text, setText] = useState('')
  useEffect(() => {
    db.from('alert_deliveries')
      .select('sent_at', { count: 'exact' })
      .eq('rule_id', ruleId)
      .order('sent_at', { ascending: false })
      .limit(1)
      .then(({ data, count: sent, error }) => {
        if (error) setText(`история не загрузилась: ${error.message}`)
        else if (sent && data?.[0]) setText(`отправлено ${count.format(sent)}, последний ${new Date(data[0].sent_at).toLocaleString('ru-RU')}`)
        else setText('ещё не срабатывал')
      })
  }, [ruleId])
  return text
}

function RuleCard({ rule, onSaved, onDeleted, onEditFilters }: {
  rule: AlertRule
  onSaved: (rule: AlertRule) => void
  onDeleted: () => void
  onEditFilters: () => void
}) {
  const [draft, setDraft] = useState(() => toDraft(rule))
  const [saving, setSaving] = useState(false)
  const deliveries = useDeliveries(rule.id)
  const id = (name: string) => `rule-${rule.id}-${name}`
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }))
  const mortgageField = (key: keyof MortgageTerms) => ({
    type: 'number',
    value: draft.mortgage[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => patch({ mortgage: { ...draft.mortgage, [key]: e.target.value } }),
  })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const changes = fromDraft(draft)
    const { error } = await db.from('alert_rules').update(changes).eq('id', rule.id)
    setSaving(false)
    if (error) {
      toast.error(`Не сохранилось: ${error.message}`)
      return
    }
    toast.success(`Алерт «${changes.name}» сохранён`)
    onSaved({ ...rule, ...changes })
  }

  const remove = async () => {
    const { error } = await db.from('alert_rules').delete().eq('id', rule.id)
    if (error) toast.error(`Не удалилось: ${error.message}`)
    else onDeleted()
  }

  return (
    <Card className={draft.enabled ? '' : 'opacity-75'}>
      <form onSubmit={save} className="contents">
        <CardHeader className="flex flex-wrap items-center gap-3">
          <Input
            aria-label="Название"
            required
            value={draft.name}
            onChange={(e) => patch({ name: e.target.value })}
            className="min-w-0 flex-[1_1_220px] font-medium"
          />
          <div className="flex items-center gap-2">
            <Switch id={id('enabled')} checked={draft.enabled} onCheckedChange={(enabled) => patch({ enabled })} />
            <Label htmlFor={id('enabled')}>{draft.enabled ? 'включён' : 'выключен'}</Label>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-[1_1_260px] text-sm">{describeFilters({ ...DEFAULT_FILTERS, ...rule.filters })}</p>
            <Button type="button" variant="outline" size="sm" onClick={onEditFilters}>
              <SlidersHorizontalIcon />Изменить фильтры
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id={id('age')} label="Дом не старше, лет" type="number" min={1} max={100} placeholder="любой" value={draft.maxAge} onChange={(e) => patch({ maxAge: e.target.value })} />
            <TextField id={id('per-run')} label="Не больше алертов за запуск" type="number" min={1} max={100} required value={draft.maxPerRun} onChange={(e) => patch({ maxPerRun: e.target.value })} />
          </div>
          <div className="flex items-start gap-2">
            <Switch id={id('mortgage')} checked={draft.mortgageOn} onCheckedChange={(mortgageOn) => patch({ mortgageOn })} />
            <Label htmlFor={id('mortgage')} className="leading-snug font-normal">
              Аренда покрывает ипотеку (только квартиры на продажу с оценкой аренды)
            </Label>
          </div>
          {draft.mortgageOn && (
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField id={id('down')} label="Взнос, %" min={0} max={100} step={5} {...mortgageField('down')} />
              <TextField id={id('rate')} label="Ставка, % годовых" min={0} max={20} step={0.1} {...mortgageField('rate')} />
              <TextField id={id('term')} label="Срок, лет" min={5} max={40} step={1} {...mortgageField('term')} />
              <TextField id={id('costs')} label="Расходы, % аренды" min={0} max={60} step={1} {...mortgageField('costs')} />
              <TextField
                id={id('surplus')}
                label="Остаток после платежа не меньше, €/мес"
                step={50}
                title="−100 — допустима доплата до €100 в месяц"
                {...mortgageField('minSurplus')}
              />
              <SelectField
                id={id('vat')}
                label="Если НДС сверху, считать цену"
                value={draft.mortgage.vatRate}
                options={[['0', 'как указана'], ['5', 'с НДС 5%'], ['19', 'с НДС 19%']]}
                onChange={(vatRate) => patch({ mortgage: { ...draft.mortgage, vatRate } })}
              />
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving}>{saving ? 'Сохраняем…' : 'Сохранить'}</Button>
          <span className="text-xs text-muted-foreground">{deliveries}</span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="ghost" className="ml-auto text-destructive">Удалить</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Удалить алерт «{rule.name}»?</AlertDialogTitle>
                <AlertDialogDescription>История отправленных алертов по нему тоже удалится.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Отмена</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={remove}>Удалить</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </form>
    </Card>
  )
}

export function AlertRules({ onEditFilters }: { onEditFilters: (rule: AlertRule) => void }) {
  const [rules, setRules] = useState<AlertRule[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error: loadError } = await db.from('alert_rules').select('*').order('id')
    if (loadError) setError(loadError.message)
    else setRules(data as AlertRule[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="mx-auto grid max-w-3xl gap-4 px-4 pb-10">
      <p className="text-sm text-muted-foreground">
        Алерты приходят в Telegram о новых и подешевевших объявлениях. Сбор проверяет правила каждые полчаса. Новый алерт
        создаётся на витрине: настройте фильтры и нажмите «Алерт по фильтрам».
      </p>
      {error && <p className="text-sm text-destructive">Не удалось загрузить: {error}</p>}
      {!rules && !error && <Skeleton className="h-64 rounded-xl" />}
      {rules?.length === 0 && <p className="text-sm text-muted-foreground">Алертов пока нет.</p>}
      {rules?.map((rule) => (
        <RuleCard
          key={rule.id}
          rule={rule}
          onSaved={(saved) => setRules((rs) => rs!.map((r) => (r.id === saved.id ? saved : r)))}
          onDeleted={load}
          onEditFilters={() => onEditFilters(rule)}
        />
      ))}
    </div>
  )
}
