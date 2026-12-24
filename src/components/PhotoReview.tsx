import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { db } from '@/lib/supabase'

type Label = 'real' | 'render' | 'skip'

interface Photo {
  url: string
  listing_id: number
  probability: number
  label: Label | null
}

interface Ad {
  id: number
  url: string
  title: string
  district: string | null
  price: number
}

const LABELS: { value: Label; text: string }[] = [
  { value: 'real', text: 'Фото' },
  { value: 'render', text: 'Рендер' },
  { value: 'skip', text: 'Не знаю' },
]

export function PhotoReview() {
  const [reviewed, setReviewed] = useState(false)
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [ads, setAds] = useState<Map<number, Ad>>(new Map())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stale = false
    setPhotos(null)
    setError(null)
    const load = async () => {
      const query = db.from('photo_labels').select('url,listing_id,probability,label')
      const { data, error: photoError } = await (reviewed ? query.not('label', 'is', null).order('labelled_at', { ascending: false }) : query.is('label', null).order('created_at', { ascending: false }).order('url')).limit(200)
      if (photoError) throw new Error(photoError.message)
      const found = data as Photo[]
      const { data: adRows, error: adError } = await db.from('residential_listings').select('id,url,title,district,price').in('id', [...new Set(found.map((p) => p.listing_id))])
      if (adError) throw new Error(adError.message)
      if (stale) return
      setAds(new Map((adRows as Ad[]).map((a) => [a.id, a])))
      setPhotos(found)
    }
    load().catch((e: Error) => !stale && setError(e.message))
    return () => {
      stale = true
    }
  }, [reviewed])

  const mark = async (url: string, label: Label) => {
    const { error: saveError } = await db.from('photo_labels').update({ label, labelled_at: new Date().toISOString() }).eq('url', url)
    if (saveError) setError(saveError.message)
    else setPhotos((all) => all!.map((p) => (p.url === url ? { ...p, label } : p)))
  }

  const byAd = new Map<number, Photo[]>()
  for (const p of photos ?? []) byAd.set(p.listing_id, [...(byAd.get(p.listing_id) ?? []), p])

  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-4 pb-10">
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-muted-foreground">
          Фото, в которых классификатор не уверен. Ответы учитываются после переобучения: <code>npm run train:photos</code>.
        </p>
        <Tabs value={reviewed ? 'done' : 'new'} onValueChange={(v) => setReviewed(v === 'done')}>
          <TabsList>
            <TabsTrigger value="new">Без ответа</TabsTrigger>
            <TabsTrigger value="done">Отвеченные</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {error && <p className="text-sm text-destructive">Ошибка: {error}</p>}
      {!photos && !error && <Skeleton className="h-64 rounded-xl" />}
      {photos?.length === 0 && <p className="text-sm text-muted-foreground">Здесь пусто.</p>}
      {[...byAd].map(([id, group]) => {
        const ad = ads.get(id)
        return (
          <Card key={id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <a href={ad?.url ?? `https://www.bazaraki.com/adv/${id}/`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">
                  {ad?.title ?? `Объявление ${id}`}
                  <ExternalLink className="size-4" />
                </a>
                {ad && <span className="text-sm font-normal text-muted-foreground">€{Number(ad.price).toLocaleString('ru-RU')} · {ad.district}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((p) => (
                <figure key={p.url} className="grid content-start gap-2">
                  <a href={p.url} target="_blank" rel="noreferrer">
                    <img src={p.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-full rounded-lg bg-muted object-contain" />
                  </a>
                  <figcaption className="text-sm text-muted-foreground">Модель: настоящее на {Math.round(p.probability * 100)}%</figcaption>
                  <div className="flex gap-2">
                    {LABELS.map(({ value, text }) => (
                      <Button key={value} size="sm" variant={p.label === value ? 'default' : 'outline'} onClick={() => mark(p.url, value)}>
                        {text}
                      </Button>
                    ))}
                  </div>
                </figure>
              ))}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
