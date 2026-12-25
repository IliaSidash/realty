import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  eur,
  fetchDuplicates,
  fetchLinkedIds,
  isFromTelegram,
  linkListings,
  listingIdFrom,
  unlinkListing,
  type DuplicateListing,
  type Listing,
  type ListingGroup,
} from '@/lib/listings'

const LISTINGS_WORD: Record<string, string> = { one: 'объявление', few: 'объявления', many: 'объявлений', other: 'объявления' }
const plural = new Intl.PluralRules('ru-RU')

export function Duplicates({ l, onGrouped }: { l: Listing; onGrouped: (l: Listing, group: ListingGroup) => void }) {
  const [items, setItems] = useState<DuplicateListing[] | null>(null)
  const [linked, setLinked] = useState<Set<number>>(new Set())
  const [adding, setAdding] = useState(false)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const grouped = l.dup_group !== null && l.dup_count > 1

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const load = () => attempt(async () => {
    const found = await fetchDuplicates(l.dup_group!)
    setLinked(await fetchLinkedIds(found.map((d) => d.id)))
    setItems(found)
  })

  const add = (e: FormEvent) => {
    e.preventDefault()
    const other = listingIdFrom(link)
    if (other === null) {
      setError('Вставьте ссылку на объявление Bazaraki или его номер')
      return
    }
    attempt(async () => {
      const group = await linkListings(l.id, other)
      setItems(null)
      setAdding(false)
      setLink('')
      onGrouped(l, group)
    })
  }

  const unlink = (id: number) => attempt(async () => {
    await unlinkListing(id)
    setItems(null)
    onGrouped(l, { dup_group: l.dup_count > 2 ? l.dup_group : null, dup_count: l.dup_count - 1, ids: [] })
  })

  const others = (items ?? []).filter((d) => d.id !== l.id)
  return (
    <div className="grid justify-items-start gap-1 text-sm">
      {grouped && items === null && (
        <Button variant="link" size="sm" className="h-auto p-0" disabled={busy} onClick={load}>
          ещё {l.dup_count - 1} {LISTINGS_WORD[plural.select(l.dup_count - 1)]} этого объекта
        </Button>
      )}
      {grouped && items !== null && (
        <ul className="grid gap-0.5 text-muted-foreground">
          {others.map((d) => (
            <li key={d.id}>
              <a href={d.url} target="_blank" rel="noopener" className="text-foreground hover:underline">{isFromTelegram(d) ? 'пост в Telegram' : `объявление ${d.id}`}</a>
              {' · '}<span className="tabular-nums">{eur.format(d.price)}</span>
              {d.first_seen_at ? ` · с ${new Date(d.first_seen_at).toLocaleDateString('ru-RU')}` : ''}
              {linked.has(d.id) && (
                <Button variant="link" size="sm" className="ml-2 h-auto p-0" disabled={busy} onClick={() => unlink(d.id)}>разъединить</Button>
              )}
            </li>
          ))}
          {others.length === 0 && <li>других активных объявлений нет</li>}
        </ul>
      )}
      {adding ? (
        <form className="flex w-full max-w-lg gap-2" onSubmit={add}>
          <Input autoFocus aria-label="Ссылка на объявление той же квартиры" placeholder="ссылка на другое объявление" value={link} onChange={(e) => setLink(e.target.value)} />
          <Button type="submit" size="sm" disabled={busy}>Объединить</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => { setAdding(false); setError(null) }}>Отмена</Button>
        </form>
      ) : (
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setAdding(true)}>это та же квартира…</Button>
      )}
      {error && <p className="text-destructive">{error}</p>}
    </div>
  )
}
