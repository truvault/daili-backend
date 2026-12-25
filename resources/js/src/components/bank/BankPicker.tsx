import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, ChevronDown, Check } from 'lucide-react'
import type { Bank } from '../../services/api'
import { bankLogos } from './bankLogos'
import { BankLogo } from './BankLogo'
import { useIsMobile } from '../../hooks/useIsMobile'
import OptionDrawer, { type OptionItem } from '../ui/OptionDrawer'

interface BankPickerProps {
  banks: Bank[]
  loading?: boolean
  selectedCode: string | null
  onSelect: (bank: Bank) => void
  placeholder?: string
}

export function BankPicker({ banks, loading, selectedCode, onSelect, placeholder = 'Select bank' }: BankPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const isMobile = useIsMobile()

  const selected = banks.find((b) => b.code === selectedCode) ?? null

  const options = useMemo<OptionItem[]>(
    () => banks.map((b) => ({
      value: b.code,
      label: bankLogos[b.code]?.label ?? b.name,
      icon: <BankLogo code={b.code} name={b.name} size={30} />,
    })),
    [banks]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return banks
    return banks.filter((b) =>
      (bankLogos[b.code]?.label ?? b.name).toLowerCase().includes(q) ||
      b.name.toLowerCase().includes(q) ||
      b.code.includes(q)
    )
  }, [banks, query])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
  }, [open])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => {
          if (isMobile) setOpen(true)
          else { setOpen((o) => !o); setQuery('') }
        }}
        className="w-full flex items-center gap-3 bg-surface-elevated text-primary text-sm px-4 py-3.5 rounded-2xl focus:outline-none text-left"
      >
        {selected ? (
          <>
            <BankLogo code={selected.code} name={selected.name} size={30} />
            <span className="flex-1 font-medium">{selected.name}</span>
            <ChevronDown size={16} className="text-muted" />
          </>
        ) : (
          <>
            <span className="w-[30px] h-[30px] rounded-full bg-surface-border text-muted text-xs flex items-center justify-center font-bold">🏦</span>
            <span className="flex-1 text-muted">{loading ? 'Loading banks…' : placeholder}</span>
            <ChevronDown size={16} className="text-muted" />
          </>
        )}
      </button>

      {isMobile && (
        <OptionDrawer
          open={open}
          onClose={() => setOpen(false)}
          title="Select bank"
          options={options}
          selected={selectedCode}
          onSelect={(option) => onSelect(banks.find((b) => b.code === option.value)!)}
          searchable
          searchPlaceholder="Search banks…"
          layerClass="z-[70]"
        />
      )}

      {open && !isMobile && (
        <div className="absolute inset-x-0 top-full mt-2 bg-surface-card rounded-2xl border border-surface-border shadow-xl z-30 overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-surface-border">
            <Search size={15} className="text-muted" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bank…"
              className="flex-1 text-sm text-primary bg-transparent outline-none focus:outline-none focus:shadow-none placeholder:text-muted"
            />
          </div>
          <div className="max-h-60 overflow-y-auto">
            {loading && (
              <p className="px-4 py-3 text-sm text-muted">Loading banks…</p>
            )}
            {!loading && filtered.length === 0 && (
              <p className="px-4 py-3 text-sm text-muted">No banks found</p>
            )}
            {filtered.map((b) => {
              const isSelected = b.code === selectedCode
              const meta = bankLogos[b.code]
              return (
                <button
                  key={b.code}
                  type="button"
                  onClick={() => { onSelect(b); setOpen(false) }}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left text-sm hover:bg-surface-hover ${isSelected ? 'bg-purple-400/10' : ''}`}
                >
                  <BankLogo code={b.code} name={b.name} size={30} />
                  <span className="flex-1 text-primary">{meta?.label ?? b.name}</span>
                  {isSelected && <Check size={16} className="text-purple-400" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
