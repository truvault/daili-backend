import React, { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useIsMobile } from '../../hooks/useIsMobile'
import OptionDrawer, { type OptionItem } from './OptionDrawer'

interface SelectFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> {
  options: OptionItem[]
  value: string
  onChange: (value: string) => void
  title?: string
  searchable?: boolean
  searchPlaceholder?: string
}

export default function SelectField({
  options,
  value,
  onChange,
  title = 'Select an option',
  searchable = false,
  searchPlaceholder,
  className = '',
  ...rest
}: SelectFieldProps) {
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)

  if (!isMobile) {
    return (
      <select {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    )
  }

  return (
    <>
      <button
        type="button"
        disabled={rest.disabled}
        onClick={() => setOpen(true)}
        className={`flex w-full items-center justify-between gap-2 text-left disabled:opacity-50 ${className}`}
      >
        <span className={`truncate ${selected ? 'text-primary' : 'text-muted'}`}>
          {selected?.label ?? title}
        </span>
        <ChevronDown size={16} className="shrink-0 text-muted" />
      </button>
      <OptionDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        options={options}
        selected={value}
        onSelect={(option) => onChange(option.value)}
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
      />
    </>
  )
}
