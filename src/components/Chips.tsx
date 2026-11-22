import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const CHIP = 'rounded-full px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground'

export function SingleChips<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      aria-label={label}
      className="flex-wrap"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
    >
      {options.map(([v, text]) => (
        <ToggleGroupItem key={v} value={v} className={CHIP}>{text}</ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function MultiChips({ label, value, options, onChange }: {
  label: string
  value: string[]
  options: [string, string][]
  onChange: (value: string[]) => void
}) {
  return (
    <ToggleGroup type="multiple" variant="outline" size="sm" aria-label={label} className="flex-wrap" value={value} onValueChange={onChange}>
      {options.map(([v, text]) => (
        <ToggleGroupItem key={v} value={v} className={CHIP}>{text}</ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
