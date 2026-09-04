import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, ChevronDown, Check } from 'lucide-react'
import type { Bank } from '../../services/api'
import { bankLogos } from './bankLogos'
import { BankLogo } from './BankLogo'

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

  const selected = banks.find((b) => b.code === selectedCode) ?? null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return banks
    return banks.filter((b) =>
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
        onClick={() => { setOpen((o) => !o); setQuery('') }}
        className="w-full flex items-center gap-3 bg-neutral-100 text-neutral-900 text-sm px-4 py-3.5 rounded-2xl border border-neutral-200 focus:border-purple-400 focus:outline-none text-left"
      >
        {selected ? (
          <>
            <BankLogo code={selected.code} name={selected.name} size={30} />
            <span className="flex-1 font-medium">{selected.name}</span>
            <ChevronDown size={16} className="text-neutral-400" />
          </>
        ) : (
          <>
            <span className="w-[30px] h-[30px] rounded-full bg-neutral-200 text-neutral-500 text-xs flex items-center justify-center font-bold">🏦</span>
            <span className="flex-1 text-neutral-400">{loading ? 'Loading banks…' : placeholder}</span>
            <ChevronDown size={16} className="text-neutral-400" />
          </>
        )}
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full mt-2 bg-white rounded-2xl border border-neutral-200 shadow-xl z-30 overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-neutral-100">
            <Search size={15} className="text-neutral-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bank…"
              className="flex-1 text-sm text-neutral-900 bg-transparent focus:outline-none placeholder:text-neutral-400"
            />
          </div>
          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="px-4 py-3 text-sm text-neutral-400">No banks found</p>
            )}
            {filtered.map((b) => {
              const isSelected = b.code === selectedCode
              const meta = bankLogos[b.code]
              return (
                <button
                  key={b.code}
                  type="button"
                  onClick={() => { onSelect(b); setOpen(false) }}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left text-sm hover:bg-neutral-50 ${isSelected ? 'bg-purple-50' : ''}`}
                >
                  <BankLogo code={b.code} name={b.name} size={30} />
                  <span className="flex-1 text-neutral-900">{meta?.label ?? b.name}</span>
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
