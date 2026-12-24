import { ChevronsUpDownIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CITIES } from '@/lib/filters'
import { count } from '@/lib/listings'
import { shortDistrict, useDistricts } from '@/lib/districts'

export function DistrictPicker({ cities, value, onChange }: {
  cities: string[]
  value: string[]
  onChange: (districts: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const { districts, error } = useDistricts()
  const shownCities = cities.length ? cities : CITIES
  const cityOf = new Map(districts.map((d) => [d.district, d.city]))
  const toggle = (district: string) =>
    onChange(value.includes(district) ? value.filter((d) => d !== district) : [...value, district])

  return (
    <div className="grid gap-1.5">
      <span className="text-sm text-muted-foreground">Районы</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" aria-expanded={open} className="justify-between font-normal">
            {value.length ? `выбрано: ${value.length}` : 'все районы'}
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
          <Command>
            <CommandInput placeholder="Найти район…" />
            <CommandList>
              <CommandEmpty>{error ? `Не загрузилось: ${error}` : 'Нет такого района'}</CommandEmpty>
              {shownCities.map((city) => (
                <CommandGroup key={city} heading={city}>
                  {districts.filter((d) => d.city === city).map((d) => (
                    <CommandItem
                      key={d.district}
                      value={d.district}
                      data-checked={value.includes(d.district)}
                      onSelect={() => toggle(d.district)}
                    >
                      <span className="flex-1">{shortDistrict(city, d.district)}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{count.format(d.listings)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {value.map((d) => (
            <Badge key={d} variant="secondary" className="gap-1 pr-1">
              {shortDistrict(cityOf.get(d) ?? '', d)}
              <button type="button" aria-label={`Убрать ${d}`} className="rounded-full hover:bg-muted-foreground/20" onClick={() => toggle(d)}>
                <XIcon className="size-3" />
              </button>
            </Badge>
          ))}
          <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onChange([])}>очистить</Button>
        </div>
      )}
    </div>
  )
}
